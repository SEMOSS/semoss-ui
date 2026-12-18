import { z } from "@semoss/ui/next";
import type { SourceAttachment } from "@/features/connectors/types";
import { readDisplayBody } from "@/features/email/message-body";
import type { InsightActions } from "@/lib/pixel";
import { callPixel, PixelError, pixel } from "@/lib/pixel";
import {
	setThreadAgent,
	type ThreadAgent,
} from "../../thread-assistant/thread-context";
import { createEmptyWorkspace } from "../state/collaboration.reducer";
import type {
	Account,
	CollaborationState,
	MainTwin,
	Memory,
	MemoryRef,
	Person,
	Profile,
	ProfileStyle,
	ReviewEntry,
	Rule,
	Settings,
	SourceStatus,
	StyleAudience,
	StyleVariant,
	Thread,
	ThreadWorkspace,
	Topic,
	TopicFile,
	WorkItem,
	WorkspaceMessage,
	WorkspaceStep,
} from "../state/collaboration.types";

// Brain and Work state loaded from the Collaboration reactors.
// Every record loads as connected (isSample false).

/** Run several statements in one request; throws on the first reactor error. */
export async function runBatch(
	actions: InsightActions,
	statements: string[],
): Promise<unknown[]> {
	if (!statements.length) return [];
	const joined = statements.join(" ");
	const response = await actions.run<unknown[]>(joined);
	const entries = response?.pixelReturn ?? [];
	if (entries.length !== statements.length)
		throw new PixelError(
			`Expected ${statements.length} results, got ${entries.length}`,
			joined,
		);
	return entries.map((entry, index) => {
		if (entry.operationType?.includes("ERROR"))
			throw new PixelError(String(entry.output), statements[index]);
		return entry.output;
	});
}

type Row = Record<string, unknown>;
type Page = { items: Row[]; total: number };

const str = (value: unknown, fallback = ""): string =>
	typeof value === "string" ? value : fallback;
const opt = (value: unknown): string | undefined =>
	typeof value === "string" ? value : undefined;
const list = <T = unknown>(value: unknown): T[] =>
	Array.isArray(value) ? (value as T[]) : [];

function initials(name: string): string {
	return (
		name
			.split(/\s+/)
			.filter(Boolean)
			.slice(0, 2)
			.map((part) => part[0]?.toUpperCase())
			.join("") || "?"
	);
}

function mapProfile(row: Row, selfId: string | undefined): Profile {
	const role = (row.role ?? {}) as Row;
	const style = (row.style ?? {}) as Row;
	const name = str(row.name, "You");
	const hours = row.workingHours as Row | string | undefined;
	return {
		id: selfId ?? "me",
		name,
		initials: initials(name),
		email: str(row.email),
		org: str(row.org),
		role: {
			value: str(role.value),
			source: role.source === "you" ? "you" : "learned",
			note: opt(role.note),
		},
		timezone: str(
			row.timezone,
			Intl.DateTimeFormat().resolvedOptions().timeZone,
		),
		workingHours:
			typeof hours === "string"
				? hours
				: hours
					? `${str(hours.start)} - ${str(hours.end)}`
					: "",
		vips: list<string>(row.vips),
		style: mapStyle(style),
	};
}

const AUDIENCES: StyleAudience[] = ["internal", "external"];

const strings = (value: unknown): string[] =>
	list(value).filter((item): item is string => typeof item === "string");

function mapVariants(
	value: unknown,
): Partial<Record<StyleAudience, StyleVariant>> {
	const row = (value ?? {}) as Row;
	const variants: Partial<Record<StyleAudience, StyleVariant>> = {};
	for (const audience of AUDIENCES) {
		const variant = row[audience] as Row | undefined;
		if (variant && str(variant.summary).trim())
			variants[audience] = {
				summary: str(variant.summary),
				examples: strings(variant.examples),
			};
	}
	return variants;
}

/** The profile's writing style, with the agreed variants and any proposal still to review. */
export function mapStyle(style: Row): ProfileStyle {
	const pending = style.pending as Row | undefined;
	const sample = pending?.sample as Row | undefined;
	return {
		summary: str(style.summary),
		source: style.source === "you" ? "you" : "learned",
		confirmed: style.confirmed === true,
		examples: strings(style.examples),
		variants: mapVariants(style.variants),
		pending:
			pending && str(pending.summary).trim()
				? {
						summary: str(pending.summary),
						examples: strings(pending.examples),
						variants: mapVariants(pending.variants),
						learnedAt: opt(pending.learnedAt),
						sample: sample
							? {
									emails: Number(sample.emails ?? 0),
									chats: Number(sample.chats ?? 0),
									windowDays: Number(sample.windowDays ?? 0),
								}
							: undefined,
					}
				: null,
		learnedAt: opt(style.learnedAt),
	};
}

const digitalTwinMcpAppSchema = z.object({
	id: z.string().trim().min(1),
	name: z.string().trim().min(1),
	type: z.literal("PROJECT"),
});

// Older servers enforce five active personas without reporting the limit.
const personaMaxActiveSchema = z
	.number()
	.int()
	.positive()
	.or(z.literal(-1))
	.catch(5);

function mapSettings(row: Row): Settings {
	return {
		brainEnabled: row.brainEnabled !== false,
		classifierEngineId: str(row.classifierEngineId),
		fileAt: Number(row.fileAt ?? 85),
		askAt: Number(row.askAt ?? 40),
		sourcesJson: (row.sourcesJson ?? {}) as Record<string, boolean>,
		memory: {
			use: (row.memory as Row | undefined)?.use !== false,
			learn: (row.memory as Row | undefined)?.learn !== false,
		},
		draftFolderId: str(row.draftFolderId),
		draftFolderName: str(row.draftFolderName),
		draftFont: str(row.draftFont) || "Aptos",
		draftFontSize: Number(row.draftFontSize ?? 12),
		draftSignatureHtml: str(row.draftSignatureHtml),
		draftSignatureOn: row.draftSignatureOn !== false,
		// older servers send none and sync every 15 minutes
		syncEveryMinutes: Number(row.syncEveryMinutes ?? 15),
		// older servers send none and cannot make avatars
		avatarGeneration: row.avatarGeneration === true,
		twinStudio: row.twinStudio === true,
		personaMaxActive: personaMaxActiveSchema.parse(row.personaMaxActive),
		// older servers send none and offer no transcripts
		meetingTranscripts: row.meetingTranscripts === true,
		webSearchEnabled: row.webSearchEnabled === true,
		digitalTwinMcpApps: list(row.digitalTwinMcpApps).flatMap((app) => {
			const result = digitalTwinMcpAppSchema.safeParse(app);
			return result.success ? [result.data] : [];
		}),
		newTopicsEveryHours: Number(row.newTopicsEveryHours ?? 24),
		// older servers send none and check no twins
		twinCheckEveryHours: Number(row.twinCheckEveryHours ?? 24),
		version: Number(row.version ?? 0),
	};
}

const MEMORY_REF_TYPES = new Set<string>([
	"person",
	"topic",
	"account",
	"thread",
]);

/** One BrainListMemories row; dismissed and superseded never reach the lists. */
export function mapMemory(row: Row): Memory {
	const source = (row.source ?? {}) as Row;
	return {
		id: str(row.id),
		kind: row.kind === "preference" ? "preference" : "fact",
		text: str(row.text),
		state:
			row.state === "suggested"
				? "suggested"
				: row.state === "active"
					? "active"
					: "dismissed",
		origin:
			row.origin === "assistant" || row.origin === "brain"
				? row.origin
				: "you",
		confirmed: row.confirmed === true,
		pinned: row.pinned === true,
		about: list<Row>(row.about).flatMap((ref): MemoryRef[] =>
			MEMORY_REF_TYPES.has(str(ref.type)) && str(ref.id)
				? [
						{
							type: str(ref.type) as MemoryRef["type"],
							id: str(ref.id),
						},
					]
				: [],
		),
		expiresAt: opt(row.expiresAt) ?? null,
		replacesId: opt(row.replacesId) ?? null,
		source: Object.fromEntries(
			["kind", "threadId", "roomId", "personId", "label"].flatMap(
				(key) => (opt(source[key]) ? [[key, opt(source[key])]] : []),
			),
		),
		createdAt: str(row.createdAt),
		updatedAt: str(row.updatedAt, str(row.createdAt)),
		isSample: false,
	};
}

const LISTED_MEMORIES = pixel("BrainListMemories", {
	state: ["active", "suggested"],
	limit: 500,
});

// the platform agent behind each thread's assistant; absent when unset or not shared with this user
function mapThreadAgent(value: unknown): ThreadAgent | null {
	const row = (value ?? {}) as Row;
	const id = str(row.id);
	return id
		? { id, name: str(row.name) || "Assistant", modelId: str(row.modelId) }
		: null;
}

/**
 * The person's own Digital Twin as `BrainGetSettings` sends it and as a save
 * answers: a name, and a picture only once they chose one.
 *
 * @param agentId - The seeded agent's id, which the settings send beside it.
 * @returns The twin, or undefined from a server that predates it.
 */
export function mapMainTwin(
	value: unknown,
	agentId: string,
): MainTwin | undefined {
	const row = (value ?? {}) as Row;
	const name = str(row.name).trim();
	if (!name) return undefined;
	const image = str(row.image);
	return {
		name,
		...(row.hasStudio === true && { hasStudio: true }),
		// sent as bare base64: its address is built once here, not on each render
		avatar: image ? `data:image/png;base64,${image}` : "",
		agentId,
	};
}

// no source-connection reactor yet (SRC-06): show what settings turns on
function mapSources(settings: Settings): SourceStatus[] {
	const labels: [string, string, string][] = [
		["email", "Outlook mail", "E"],
		["calendar", "Outlook calendar", "C"],
		["teams", "Teams chats", "T"],
	];
	return labels.map(([id, label, mark]) => ({
		id,
		label,
		mark,
		status: settings.sourcesJson[id] ? "connected" : "off",
		lastSync: null,
		scope: "",
		volume: null,
		permission: "",
		isSample: false,
	}));
}

/** A topic's linked files, as BrainGetTopic and BrainLinkTopicFile answer them. */
export function mapTopicFiles(rows: unknown): TopicFile[] {
	return list<Row>(rows).map((file) => ({
		itemId: str(file.itemId),
		driveId: opt(file.driveId),
		name: str(file.name, "Untitled file"),
		source: file.source === "teams" ? "teams" : "onedrive",
		webUrl: opt(file.webUrl),
	}));
}

/** A topic's linked M365 folders, as BrainGetTopic and BrainLinkTopicM365Folder answer them. */
export function mapTopicM365Folders(
	rows: unknown,
): import("@/features/connectors/api/m365-folders").TopicM365Folder[] {
	return list<Row>(rows).map((folder) => ({
		linkId: str(folder.linkId),
		kind:
			(folder.kind as "drive_folder" | "channel_files") ?? "drive_folder",
		displayName: str(folder.displayName),
		driveId: opt(folder.driveId),
		itemId: opt(folder.itemId),
		teamId: opt(folder.teamId),
		channelId: opt(folder.channelId),
		siteId: opt(folder.siteId),
		webUrl: opt(folder.webUrl),
		state: (folder.state as "ok" | "no_access") ?? "ok",
		checkedAt: opt(folder.checkedAt),
	}));
}

export function mapTopic(row: Row): Topic {
	const stats = (row.stats ?? {}) as Row;
	return {
		id: str(row.id),
		name: str(row.name),
		short: str(row.short, str(row.name)),
		accountId: opt(row.accountId) ?? null,
		kind: (row.kind as Topic["kind"]) ?? "internal",
		color: str(row.color, "#8a9099"),
		status: (row.status as Topic["status"]) ?? "active",
		description: str(row.description),
		keywords: list<string>(row.keywords),
		people: list<Row>(row.people).map((person) => ({
			personId: str(person.personId),
			role: str(person.role),
			engagement:
				typeof person.engagement === "number"
					? person.engagement
					: null,
			state:
				(person.state as Topic["people"][number]["state"]) ?? "member",
			origin:
				(person.origin as Topic["people"][number]["origin"]) ?? "brain",
			reason: opt(person.reason),
			vip: person.vip === true,
		})),
		calendarSeries: list<string>(row.calendarSeries),
		folders: list<Row>(row.folders).map((folder) => ({
			id: str(folder.id),
			path: str(folder.path),
			origin: opt(folder.origin),
		})),
		files: mapTopicFiles(row.files),
		m365Folders: mapTopicM365Folders(row.m365Folders),
		stats: {
			threads: Number(stats.threads ?? 0),
			openItems: Number(stats.openItems ?? 0),
			lastActivity: str(stats.lastActivity),
		},
		isSample: false,
	};
}

export function mapPerson(row: Row): Person {
	const channels = (row.channels ?? {}) as Row;
	const name = str(row.name, str(row.email, "Unknown"));
	return {
		id: str(row.id),
		name,
		initials: str(row.initials, initials(name)),
		email: opt(row.email) ?? null,
		accountId: opt(row.accountId) ?? null,
		title: str(row.title),
		relationship: str(row.relationship),
		color: str(row.color, "#8a9099"),
		vip: row.vip === true,
		neverIngest: row.neverIngest === true,
		strength: typeof row.strength === "number" ? row.strength : null,
		lastContact: opt(row.lastContact) ?? null,
		channels: {
			email: Number(channels.email ?? 0),
			teams: Number(channels.teams ?? 0),
			meetings: Number(channels.meetings ?? 0),
		},
		topics: list<string>(row.topics),
		automated: row.automated === true ? true : undefined,
		// live people always carry a follow state; null means not followed
		follow:
			row.follow === "following" ||
			row.follow === "suggested" ||
			row.follow === "declined"
				? row.follow
				: null,
		followReason: opt(row.followReason),
		department: opt(row.department),
		isSample: false,
	};
}

const SOURCE_KINDS: Record<string, NonNullable<Thread["source"]>["kind"]> = {
	email: "outlook",
	teams: "teams",
	calendar: "calendar",
};

export function mapThread(row: Row): Thread {
	const channel = (row.channel as Thread["channel"]) ?? "email";
	// Brain ids are internal ids. Only expose a source target when the server supplies its native id.
	const nativeId =
		channel === "teams"
			? str(row.conversationId)
			: str(row.latestMessageId);
	return {
		id: str(row.id),
		channel,
		// Teams chat identity is distinct from the latest message identity.
		source: nativeId
			? {
					kind: SOURCE_KINDS[channel] ?? "outlook",
					nativeId,
					conversationId: opt(row.conversationId),
				}
			: undefined,
		subject: str(row.subject, "(no subject)"),
		topicLinks: list<Row>(row.topicLinks).map((link) => ({
			topicId: str(link.topicId),
			source:
				(link.source as Thread["topicLinks"][number]["source"]) ??
				"suggested",
			confidence:
				typeof link.confidence === "number" ? link.confidence : null,
			primary: link.primary === true,
		})),
		participants: list<Row>(row.participants).map((participant) => ({
			personId: str(participant.personId),
			name: opt(participant.name),
			email: opt(participant.email),
			role: str(participant.role),
			included: participant.included !== false,
			excludedBy:
				participant.excludedBy === "rule"
					? "rule"
					: participant.excludedBy
						? "you"
						: undefined,
			excludedOn: opt(participant.excludedOn),
			hiddenCount:
				typeof participant.hiddenCount === "number"
					? participant.hiddenCount
					: undefined,
		})),
		muted: row.muted === true,
		automated: row.automated === true ? true : undefined,
		notAutomated: row.notAutomated === true ? true : undefined,
		messageCount: Number(row.messageCount ?? 0),
		lastAt: str(row.lastAt),
		roomId: opt(row.roomId) ?? null,
		summary: str(row.summary),
		summaryAt: opt(row.summaryAt),
		summaryCurrent: row.summaryCurrent === true,
		summaryPending: row.summaryPending === true ? true : undefined,
		needsTopicChoice: row.needsTopicChoice === true ? true : undefined,
		isSample: false,
	};
}

export function mapItem(row: Row): WorkItem {
	return {
		id: str(row.id),
		threadId: str(row.threadId),
		channel: (row.channel as WorkItem["channel"]) ?? "email",
		actorId: str(row.actorId, str(row.origin, "brain")),
		title: str(row.title),
		askType: (row.askType as WorkItem["askType"]) ?? "reply",
		priority: (opt(row.priority) as WorkItem["priority"]) ?? null,
		score: typeof row.score === "number" ? row.score : null,
		reasons: list<string>(row.reasons),
		due: opt(row.due) ?? null,
		received: str(row.received),
		status: (row.status as WorkItem["status"]) ?? "open",
		topicIds: list<string>(row.topicIds),
		suggested: row.suggested === true ? true : undefined,
		completedAt: row.status === "done" ? opt(row.closedAt) : undefined,
		closedReason: opt(row.closedReason),
		snoozeUntil: opt(row.snoozeUntil),
		isSample: false,
	};
}

// the UI keys a new-topic review on the candidate topic and an add-person review on its topic
function mapReview(row: Row, topics: Topic[]): ReviewEntry {
	const data = (row.data ?? {}) as Row;
	const kind = row.kind as ReviewEntry["kind"];
	const candidateId = opt(data.candidate);
	const candidate = topics.find((topic) => topic.id === candidateId);
	return {
		id: str(row.id),
		kind,
		text: str(row.text),
		detail: str(row.detail),
		refId:
			kind === "new_topic"
				? (candidateId ?? null)
				: (opt(row.refId) ?? null),
		status: (row.status as ReviewEntry["status"]) ?? "open",
		actions: list<string>(row.actions),
		resolvedAt: opt(row.resolvedAt),
		topicId: kind === "add_person" ? opt(data.suggestedTopic) : undefined,
		candidates:
			kind === "topic_choice"
				? list<string>(data.candidates).map(String)
				: undefined,
		candidate:
			kind === "new_topic"
				? {
						name: candidate?.name ?? str(row.text),
						accountId: candidate?.accountId ?? null,
					}
				: undefined,
	};
}

/** Loads Collaboration state. Checks `BrainGetSettings` first so live mode (`brainEnabled === false`) runs only 4 small calls. */
export async function loadLiveState(
	actions: InsightActions,
): Promise<CollaborationState> {
	const [settingsRow] = (await runBatch(actions, [
		pixel("BrainGetSettings"),
	])) as [Row];
	const settings = mapSettings(settingsRow);
	const threadAgent = mapThreadAgent(settingsRow.assistantAgent);
	setThreadAgent(threadAgent);
	const mainTwin = mapMainTwin(settingsRow.mainTwin, threadAgent?.id ?? "");

	if (settings.brainEnabled === false) {
		const [profileRow, rulesPage, memoriesPage] = (await runBatch(actions, [
			pixel("BrainGetProfile"),
			pixel("BrainListRules"),
			LISTED_MEMORIES,
		])) as [Row, Page, Page];
		const profile = mapProfile(profileRow, undefined);
		return {
			today: new Date().toISOString().slice(0, 10),
			topics: [],
			people: [],
			threads: [],
			items: [],
			reviews: [],
			accounts: [],
			profile,
			liveProfile: profile,
			mainTwin,
			settings,
			rules: rulesPage.items.map(
				(row) => ({ ...row, isSample: false }) as unknown as Rule,
			),
			sources: mapSources(settings),
			workspaces: {},
			memories: memoriesPage.items.map(mapMemory),
			openThreadIds: [],
			sequence: 1,
		};
	}

	const [
		profileRow,
		accountsPage,
		topicsPage,
		peoplePage,
		threadsPage,
		itemsPage,
		openReviews,
		acceptedReviews,
		dismissedReviews,
		rulesPage,
		roomsPage,
		workspacesPage,
		memoriesPage,
	] = (await runBatch(actions, [
		pixel("BrainGetProfile"),
		pixel("BrainListAccounts", { limit: 1000 }),
		pixel("BrainListTopics", { limit: 1000 }),
		pixel("BrainListPeople", { limit: 5000 }),
		pixel("BrainListThreads", { limit: 5000, detail: true }),
		pixel("WorkListItems", { view: "all", limit: 5000 }),
		pixel("BrainListReview", { status: "open", limit: 1000 }),
		pixel("BrainListReview", { status: "accepted", limit: 1000 }),
		pixel("BrainListReview", { status: "dismissed", limit: 1000 }),
		pixel("BrainListRules"),
		pixel("WorkListOpenRooms"),
		pixel("WorkListWorkspaces"),
		LISTED_MEMORIES,
	])) as [
		Row,
		Page,
		Page,
		Page,
		Page,
		Page,
		Page,
		Page,
		Page,
		Page,
		Page,
		Page,
		Page,
	];

	// Repeated list rows must not duplicate navigation entries or detail requests.
	const topicIds = [
		...new Set(topicsPage.items.map((topic) => str(topic.id))),
	];
	// topic people come from the detail call; topic notes are memories
	const topicRows = (await runBatch(
		actions,
		topicIds.map((topicId) => pixel("BrainGetTopic", { topicId })),
	)) as Row[];
	const topics = topicRows.map(mapTopic);
	const people = peoplePage.items.map(mapPerson);
	const self = people.find((person) => person.relationship === "self");
	const profile = mapProfile(profileRow, self?.id);

	return {
		today: new Date().toISOString().slice(0, 10),
		topics,
		people,
		threads: threadsPage.items.map(mapThread),
		items: itemsPage.items.map(mapItem),
		reviews: [
			...openReviews.items,
			...acceptedReviews.items,
			...dismissedReviews.items,
		].map((row) => mapReview(row, topics)),
		accounts: accountsPage.items as unknown as Account[],
		profile,
		liveProfile: profile,
		mainTwin,
		settings,
		rules: rulesPage.items.map(
			(row) => ({ ...row, isSample: false }) as unknown as Rule,
		),
		sources: mapSources(settings),
		workspaces: mapWorkspaces(workspacesPage),
		memories: memoriesPage.items.map(mapMemory),
		openThreadIds: roomsPage.items.map((room) => str(room.threadId)),
		sequence: 1,
	};
}

// a due day is saved as midnight UTC; as a plain date it shows on that day in every time zone
export function dueDay(value: unknown): string | null {
	const due = opt(value);
	// a due is a day: the server stores it at noon UTC (older rows at midnight), which is the next day east of
	// UTC+11 when read as an instant
	return due && /T(00|12):00:00(\.0+)?Z$/.test(due)
		? due.slice(0, 10)
		: (due ?? null);
}

/** A due to read in local time: a plain due day becomes its local midnight, so it shows on that day. */
export function localDue(value: unknown): string | null {
	const day = dueDay(value);
	return day && /^\d{4}-\d{2}-\d{2}$/.test(day) ? `${day}T00:00` : day;
}

function mapStep(step: Row): WorkspaceStep {
	return {
		id: str(step.id),
		text: str(step.text),
		ownerId: str(step.ownerId, "me"),
		due: dueDay(step.due),
		status: str(step.status, "open") as WorkspaceStep["status"],
		kind: str(step.kind, "task") as WorkspaceStep["kind"],
		itemId: opt(step.itemId),
		linkTopicId: opt(step.linkTopicId),
		...(step.origin === "brain" ? { isGenerated: true } : {}),
	};
}

// saved steps; messages load when the thread opens, and a thread's facts are memories
export function mapWorkspaces(page: Page): Record<string, ThreadWorkspace> {
	return Object.fromEntries(
		page.items.map((row) => [
			str(row.threadId),
			{
				...createEmptyWorkspace(),
				steps: list<Row>(row.steps).map(mapStep),
			},
		]),
	);
}

const attachmentSchema = z.object({
	id: z.string().min(1),
	name: z.string(),
	contentType: z.string().optional(),
	size: z.number().nonnegative().optional(),
	kind: z.string().optional(),
});

/**
 * An email's attachments; only a file carries bytes the thread can stage.
 * Malformed entries are skipped rather than failing the whole page.
 */
function mapAttachments(
	value: unknown,
	messageId: string,
): SourceAttachment[] | undefined {
	const attachments = list(value).flatMap((item): SourceAttachment[] => {
		const parsed = attachmentSchema.safeParse(item);
		if (!parsed.success) return [];
		const { id, name, contentType, size, kind } = parsed.data;
		return [
			{
				id,
				name: name || "Attachment",
				...(contentType ? { contentType } : {}),
				...(size === undefined ? {} : { size }),
				isFile: kind === undefined || kind === "file",
				messageId,
			},
		];
	});
	return attachments.length ? attachments : undefined;
}

// To or Cc as names, the address when the source gave no name; undefined when empty
function recipientNames(value: unknown): string[] | undefined {
	const names = list<Row>(value)
		.map((recipient) => str(recipient.name) || str(recipient.address))
		.filter(Boolean);
	return names.length ? names : undefined;
}

const threadPageSchema = z.object({
	threadId: z.string().optional(),
	source: z.string().optional(),
	messages: z.array(z.record(z.string(), z.unknown())),
	hasMore: z.boolean().optional(),
	nextCursor: z.string().min(1).optional(),
	hiddenCount: z.number().optional(),
	unavailableCount: z.number().optional(),
});

export interface ThreadMessagePage {
	/** Where Brain got the thread: "email", "teams", or "calendar". */
	source?: string;
	messages: WorkspaceMessage[];
	hasMore: boolean;
	nextCursor?: string;
	hiddenCount: number;
	unavailableCount: number;
}

/** Read one source page, validating continuation metadata at the boundary. */
export async function readThreadMessagesPage(
	actions: InsightActions,
	threadId: string,
	cursor?: string,
	// first read the mailbox for mail Brain does not hold yet; the server throttles it
	refresh = false,
): Promise<ThreadMessagePage> {
	const [raw] = (await runBatch(actions, [
		pixel("BrainGetThreadMessages", {
			threadId,
			limit: 100,
			includeDisplayBody: true,
			includeAttachments: true,
			cursor,
			refresh: refresh || undefined,
		}),
	])) as [Row];
	const out = threadPageSchema.parse(raw);
	if (out.threadId && out.threadId !== threadId)
		throw new Error("Received history for a different thread.");
	const messages: WorkspaceMessage[] = out.messages.map((message) => ({
		id: str(message.id),
		subject: opt(message.subject),
		fromName: opt(message.fromName),
		fromAddress: opt(message.fromAddress),
		fromId: str(message.fromId),
		at: str(message.at),
		text: str(message.text),
		displayBody: readDisplayBody(message.displayBody),
		excluded: message.excluded === true ? true : undefined,
		history: message.history === true ? true : undefined,
		to: recipientNames(message.to),
		cc: recipientNames(message.cc),
		webLink:
			typeof message.webLink === "string" &&
			message.webLink.startsWith("https://")
				? message.webLink
				: undefined,
		attachments: mapAttachments(message.attachments, str(message.id)),
	}));
	return {
		source: out.source,
		messages,
		hasMore: out.hasMore ?? false,
		nextCursor: out.nextCursor,
		hiddenCount: out.hiddenCount ?? 0,
		unavailableCount: out.unavailableCount ?? 0,
	};
}

const threadInsightsSchema = z.object({
	threadId: z.string(),
	status: z.enum(["running", "done", "failed"]),
	error: z.string().nullish(),
	summary: z.string().nullish(),
	summaryAt: z.string().nullish(),
	summaryCurrent: z.boolean(),
	steps: z.array(z.record(z.string(), z.unknown())),
});

/** A thread's summary run on the server, and the summary and steps it left. */
export interface ThreadInsightsResult {
	status: "running" | "done" | "failed";
	error: string;
	summary: string;
	summaryAt?: string;
	summaryCurrent: boolean;
	steps: WorkspaceStep[];
}

async function runThreadInsights(
	actions: InsightActions,
	statement: string,
	threadId: string,
): Promise<ThreadInsightsResult> {
	const [raw] = await runBatch(actions, [statement]);
	const out = threadInsightsSchema.parse(raw);
	if (out.threadId !== threadId)
		throw new Error("Received a summary for a different thread.");
	return {
		status: out.status,
		error: out.error ?? "",
		summary: out.summary ?? "",
		summaryAt: out.summaryAt ?? undefined,
		summaryCurrent: out.summaryCurrent,
		steps: out.steps.map(mapStep),
	};
}

/**
 * Ask Brain to summarize the thread and find its action items in the background, outside its assistant room.
 * Without force the server does nothing when the summary already covers the newest message.
 */
export function summarizeThread(
	actions: InsightActions,
	threadId: string,
	force: boolean,
): Promise<ThreadInsightsResult> {
	return runThreadInsights(
		actions,
		pixel("WorkSummarizeThread", { threadId, force: force || undefined }),
		threadId,
	);
}

/** Poll a summary run started by {@link summarizeThread}, a sync, or another tab. */
export function readThreadInsights(
	actions: InsightActions,
	threadId: string,
): Promise<ThreadInsightsResult> {
	return runThreadInsights(
		actions,
		pixel("WorkGetThreadInsights", { threadId }),
		threadId,
	);
}

/** Refresh work metadata through existing bounded reads without reloading the application. */
export async function readWorkUpdates(actions: InsightActions): Promise<
	Pick<
		CollaborationState,
		"threads" | "workspaces" | "items" | "memories"
	> & {
		lastMailCheck: MailCheck | null;
	}
> {
	const outputs = await runBatch(actions, [
		pixel("BrainListThreads", { limit: 5000, detail: true }),
		pixel("WorkListWorkspaces"),
		pixel("WorkListItems", { view: "all", limit: 5000 }),
		pixel("BrainGetJob", { kind: "sync" }),
		LISTED_MEMORIES,
	]);
	const schema = z.object({
		items: z.array(z.record(z.string(), z.unknown())),
		total: z.number().optional().default(0),
	});
	const [threads, workspaces, items] = outputs
		.slice(0, 3)
		.map((output) => schema.parse(output));
	return {
		threads: threads.items.map(mapThread),
		workspaces: mapWorkspaces(workspaces),
		items: items.items.map(mapItem),
		memories: schema.parse(outputs[4]).items.map(mapMemory),
		lastMailCheck: mapMailCheck(outputs[3]),
	};
}

/** Read one topic in full after an assistant creates or changes it, by id or by a name that picks one. */
export async function readTopic(
	actions: InsightActions,
	topic: { topicId?: string; topic?: string },
): Promise<Topic> {
	return mapTopic(
		await callPixel(
			actions,
			pixel("BrainListTopics", topic),
			z.object({ id: z.string().min(1) }).passthrough(),
		),
	);
}

/** What the thread's assistant gets from memory: BrainRecallMemories. */
export interface ThreadRecall {
	enabled: boolean;
	items: (Memory & { bucket: string })[];
	hidden: number;
	prompt: string | null;
}

export async function readThreadRecall(
	actions: InsightActions,
	threadId: string,
): Promise<ThreadRecall> {
	const [output] = (await runBatch(actions, [
		pixel("BrainRecallMemories", { threadId }),
	])) as Row[];
	return {
		enabled: output?.enabled !== false,
		items: list<Row>(output?.items).map((row) => ({
			...mapMemory(row),
			bucket: str(row.bucket),
		})),
		hidden: Number(output?.hidden ?? 0),
		prompt: opt(output?.prompt) ?? null,
	};
}

/** The newest mail sync on the server, from whichever trigger ran it (Refresh, a send, later the webhook). */
export interface MailCheck {
	status: "running" | "done" | "failed";
	/** When it finished, or started while still running. */
	at: string;
	error: string;
	/** Thread summaries from the sync still being written. */
	insightsPending: number;
}

function mapMailCheck(output: unknown): MailCheck | null {
	const job = (output ?? {}) as Row;
	const status = opt(job.status);
	if (status !== "running" && status !== "done" && status !== "failed")
		return null;
	return {
		status,
		at: str(job.finishedAt) || str(job.startedAt),
		error: str(job.error),
		insightsPending: Number(job.insightsPending) || 0,
	};
}

/** Only the newest sync and its pending summaries: cheap enough to poll while they finish. */
export async function readMailCheck(
	actions: InsightActions,
): Promise<MailCheck | null> {
	const [job] = await runBatch(actions, [
		pixel("BrainGetJob", { kind: "sync" }),
	]);
	return mapMailCheck(job);
}

export type SyncOutcome = "new" | "updated" | "cleared" | "automated" | "quiet";

export interface MailSyncResult {
	/** Messages newly brought in through the rules gate (kept-out mail is not counted). */
	newMessages: number;
	/** Reply items closed because the owner answered. */
	closedByReply: number;
	/** Threads with new mail by where they went. */
	outcomes: Partial<Record<SyncOutcome, number>>;
	/** Up to 50 of those threads, for "What came in". */
	changes: { threadId: string; outcome: SyncOutcome }[];
}

const SYNC_OUTCOMES = new Set<string>([
	"new",
	"updated",
	"cleared",
	"automated",
	"quiet",
]);

const SYNC_POLL_MS = 1500;
const SYNC_TIMEOUT_MS = 10 * 60_000;

/** Pull new mail (and Teams when on) from Microsoft 365 through the shared sync job, then return its counts. */
export async function syncMail(
	actions: InsightActions,
	wait: (ms: number) => Promise<void> = (ms) =>
		new Promise((resolve) => setTimeout(resolve, ms)),
): Promise<MailSyncResult> {
	const job = z.object({
		status: z.string().optional(),
		error: z.string().nullish(),
		counts: z.record(z.string(), z.unknown()).nullish(),
	});
	const [started] = await runBatch(actions, [pixel("BrainSync")]);
	let current = job.parse(started);
	const deadline = Date.now() + SYNC_TIMEOUT_MS;
	while (current.status === "running") {
		if (Date.now() > deadline)
			throw new Error("Checking for new mail is taking too long.");
		await wait(SYNC_POLL_MS);
		const [polled] = await runBatch(actions, [
			pixel("BrainGetJob", { kind: "sync" }),
		]);
		current = job.parse(polled);
	}
	if (current.status !== "done")
		throw new Error(current.error || "Checking for new mail failed.");
	const count = (key: string) => {
		const value = Number(current.counts?.[key]);
		return Number.isFinite(value) ? value : 0;
	};
	const outcomes = (current.counts?.outcomes ?? {}) as Record<
		string,
		unknown
	>;
	const changes = Array.isArray(current.counts?.changes)
		? (current.counts.changes as Row[])
		: [];
	return {
		newMessages: count("imported"),
		closedByReply: count("closedByReply"),
		outcomes: Object.fromEntries(
			Object.entries(outcomes)
				.filter(([key]) => SYNC_OUTCOMES.has(key))
				.map(([key, value]) => [key, Number(value) || 0]),
		),
		changes: changes
			.filter(
				(change) =>
					typeof change.threadId === "string" &&
					SYNC_OUTCOMES.has(String(change.outcome)),
			)
			.map((change) => ({
				threadId: String(change.threadId),
				outcome: change.outcome as SyncOutcome,
			})),
	};
}
