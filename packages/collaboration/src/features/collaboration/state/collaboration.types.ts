import type { TopicM365Folder as ApiTopicM365Folder } from "@/features/connectors/api/m365-folders";
import type { SourceAttachment } from "@/features/connectors/types";
import type { DisplayBody } from "@/features/email/message-body";

/** Session-only collaboration records; imported identities retain nullable fields. */
export type Channel = "email" | "teams" | "calendar" | "room" | "task";
type TopicKind = "client" | "internal" | "event" | "personal";
type TopicStatus = "suggested" | "active" | "dormant" | "archived";
type PersonState = "member" | "suggested" | "removed";
type ItemStatus = "open" | "waiting" | "done" | "dismissed" | "snoozed";
type AskType =
	| "reply"
	| "approve"
	| "attend"
	| "review"
	| "waiting_on"
	| "errand"
	| "fyi";
type Priority = "P0" | "P1" | "P2" | "P3";

export interface Account {
	id: string;
	name: string;
	domain: string;
	kind: "client" | "internal" | "other";
	color: string;
}

interface TopicPerson {
	personId: string;
	role: string;
	engagement: number | null;
	state: PersonState;
	origin: "you" | "brain" | "assistant";
	reason?: string;
	/** VIP in this topic only: their mail here ranks higher and files here more readily. Members only. */
	vip?: boolean;
}

/** A OneDrive or Teams file linked to a topic; the file stays where it is in Microsoft 365. */
export interface TopicFile {
	/** The file's id in its drive, which with the drive's id is how Microsoft 365 finds it again. */
	itemId: string;
	driveId?: string;
	/** As Microsoft 365 named it when it was linked. */
	name: string;
	/** The app it was picked in. */
	source: "onedrive" | "teams";
	/** Opens it in its own app; as it was when the file was linked. */
	webUrl?: string;
}

/** A Microsoft 365 folder (Teams channel or OneDrive folder) linked to a topic. */
export type TopicM365Folder = ApiTopicM365Folder;

export interface Topic {
	id: string;
	name: string;
	short: string;
	accountId: string | null;
	kind: TopicKind;
	color: string;
	status: TopicStatus;
	description: string;
	keywords: string[];
	people: TopicPerson[];
	calendarSeries: string[];
	/** Outlook folders the topic stands for; mail in them is filed under it. */
	folders?: { id: string; path: string; origin?: string | null }[];
	/** OneDrive and Teams files the owner linked to the topic. */
	files?: TopicFile[];
	/** Microsoft 365 folders (Teams channels, OneDrive folders) linked to the topic. */
	m365Folders?: TopicM365Folder[];
	stats: { threads: number; openItems: number; lastActivity: string };
	isSample: boolean;
}

export interface Person {
	id: string;
	name: string;
	initials: string;
	email: string | null;
	accountId: string | null;
	title: string;
	relationship: string;
	color: string;
	vip: boolean;
	neverIngest: boolean;
	strength: number | null;
	lastContact: string | null;
	channels: { email: number; teams: number; meetings: number };
	topics: string[];
	automated?: boolean;
	/** Your people: following (VIPs always), suggested by Brain, declined. Unset in sample data. */
	follow?: "following" | "suggested" | "declined" | null;
	followReason?: string;
	department?: string;
	isSample: boolean;
}

/** Your people: VIPs, the people you follow, and every sample contact (sample data has no follow state). */
export function isFollowed(person: Person): boolean {
	return (
		person.vip ||
		person.follow === "following" ||
		person.follow === undefined
	);
}

export interface ThreadTopicLink {
	topicId: string;
	source: "you" | "confirmed" | "suggested";
	confidence: number | null;
	primary: boolean;
}

interface Participant {
	personId: string;
	/** From the thread itself, for when the person is not loaded. */
	name?: string;
	email?: string;
	role: string;
	included: boolean;
	excludedBy?: "you" | "rule";
	excludedOn?: string;
	hiddenCount?: number;
}

interface SourceReference {
	kind: "outlook" | "teams" | "calendar";
	nativeId: string;
	webLink?: string;
	folder?: string;
	bodyTruncated?: boolean;
	conversationId?: string;
}

export interface Thread {
	id: string;
	channel: Channel;
	subject: string;
	topicLinks: ThreadTopicLink[];
	participants: Participant[];
	muted: boolean;
	automated?: boolean;
	/** You said a person writes here; the sort never marks it automated again. */
	notAutomated?: boolean;
	messageCount: number;
	lastAt: string;
	roomId: string | null;
	summary: string;
	/** When Brain last wrote the summary and action items; absent when it never has. */
	summaryAt?: string;
	/** The summary was made from the thread's newest message. */
	summaryCurrent?: boolean;
	/** A summary is being made on the server. */
	summaryPending?: boolean;
	needsTopicChoice?: boolean;
	when?: string;
	conflict?: string;
	source?: SourceReference;
	isSample: boolean;
}

export interface Room {
	id: string;
	title?: string;
	lastActivity: string;
}

export interface WorkItem {
	id: string;
	threadId: string;
	channel: Channel;
	actorId: string;
	title: string;
	askType: AskType;
	priority: Priority | null;
	score: number | null;
	reasons: string[];
	due: string | null;
	received: string;
	status: ItemStatus;
	topicIds: string[];
	suggested?: boolean;
	completedAt?: string;
	/** Why it closed; "no_response_needed" is the owner's correction for the classifier. */
	closedReason?: string;
	snoozeUntil?: string;
	snoozedFrom?: "open" | "waiting";
	/** Legacy single room; prefer rooms array for multiple chats. */
	roomId?: string;
	/** Multiple chat rooms linked to this work item, newest first. */
	rooms?: Room[];
	isSample: boolean;
}

export interface ReviewEntry {
	id: string;
	kind: "new_topic" | "topic_choice" | "add_person" | "unassigned";
	text: string;
	detail: string;
	refId: string | null;
	status: "open" | "accepted" | "dismissed";
	actions: string[];
	resolvedAt?: string;
	topicId?: string;
	/** A topic choice's candidate topics: one to confirm or two to pick between. */
	candidates?: string[];
	candidate?: {
		name: string;
		accountId: string | null;
		mergeCandidate?: string | null;
	};
}

export interface Rule {
	id: string;
	kind:
		| "never_sender"
		| "never_domain"
		| "never_folder"
		| "never_keyword"
		| "exclude_topic"
		| "exclude_channel"
		| "exclude_everywhere"
		| "mute_sender";
	value: string;
	topicId?: string;
	personId?: string;
	channel?: string;
	note?: string;
	createdBy: string;
	createdAt: string;
	disabledAt?: string;
	isSample?: boolean;
}

export interface Profile {
	id: string;
	name: string;
	initials: string;
	email: string;
	org: string;
	role: { value: string; source: "learned" | "you"; note?: string };
	timezone: string;
	workingHours: string;
	vips: string[];
	style: ProfileStyle;
}

/** Who a writing-style variant is for: everyone addressed is in the owner's organisation, or someone is outside it. */
export type StyleAudience = "internal" | "external";

export interface StyleVariant {
	summary: string;
	examples: string[];
}

/** A style the owner has not agreed to yet. The server never uses it when drafting. */
export interface StyleProposal {
	summary: string;
	examples: string[];
	variants: Partial<Record<StyleAudience, StyleVariant>>;
	learnedAt?: string;
	sample?: { emails: number; chats: number; windowDays: number };
}

export interface ProfileStyle {
	summary: string;
	source: "learned" | "you";
	confirmed: boolean;
	examples: string[];
	/** Agreed audience-specific styles; absent on profiles saved before variants existed. */
	variants?: Partial<Record<StyleAudience, StyleVariant>>;
	/** The learned proposal waiting for the owner's review. */
	pending?: StyleProposal | null;
	learnedAt?: string;
}

/** The owner's Brain preferences and read-only capabilities reported by the server. */
export interface Settings {
	/** Read-only: whether legacy Brain pre-ingestion, Topics, and auto-built Work are enabled (true unless COLLAB_BRAIN=false). */
	brainEnabled?: boolean;
	classifierEngineId: string;
	fileAt: number;
	askAt: number;
	sourcesJson: Record<string, boolean>;
	/** Memory in the thread assistant, and suggestions from finished chats. */
	memory: { use: boolean; learn: boolean };
	/** The Outlook folder drafts are left in; blank means the mailbox's own Drafts. */
	draftFolderId: string;
	draftFolderName: string;
	/** How drafts look: font, size in pt, and the signature copied from sent mail. */
	draftFont: string;
	draftFontSize: number;
	draftSignatureHtml: string;
	draftSignatureOn: boolean;
	/** Minutes between background syncs while the app is closed; 0 turns them off. */
	syncEveryMinutes: number;
	/** Read-only: the server has an image model set for Digital Twin avatar options. */
	avatarGeneration: boolean;
	/** The server can keep a private full-body avatar and its scenes. */
	twinStudio?: boolean;
	/** Active personas allowed per creator, or -1 when the server sets no limit. */
	personaMaxActive: number;
	/** Read-only: the server's Microsoft sign in asks for the scope a meeting's transcript is read with. */
	meetingTranscripts: boolean;
	/** Whether the deployment offers the Web Search MCP to personal chats and custom routines. */
	webSearchEnabled: boolean;
	/** Theme apps the server resolved for this user's private Digital Twin chats. */
	digitalTwinMcpApps: { id: string; name: string; type: "PROJECT" }[];
	/** Hours between looks for new topics in mail no topic holds: 0 never, 24 daily, 72 every 3 days, 168 weekly. */
	newTopicsEveryHours: number;
	/** Hours between checks of the owner's Digital Twins for copies whose original changed: 0 never, 1, 4, 24 daily. */
	twinCheckEveryHours: number;
	version: number;
}

/** True unless the server explicitly disables Brain mode (`COLLAB_BRAIN=false`). */
export function isBrainEnabled(
	settings?: Pick<Settings, "brainEnabled"> | null,
): boolean {
	return settings?.brainEnabled !== false;
}

type MemoryRefType = "person" | "topic" | "account" | "thread";

/** Who or what a memory is about. */
export interface MemoryRef {
	type: MemoryRefType;
	id: string;
}

/** One statement the thread assistant keeps across threads (Brain memory). */
export interface Memory {
	id: string;
	/** preference: how the owner wants things done; fact: something true about a person, topic, account, or thread. */
	kind: "preference" | "fact";
	text: string;
	/** active is used; suggested waits for the owner; dismissed was undone or turned down. */
	state: "active" | "suggested" | "dismissed";
	/** you typed it; the assistant saved it in a chat; Brain proposed it from a finished chat. */
	origin: "you" | "assistant" | "brain";
	/** Typed, accepted, edited, or confirmed by the owner; only then a preference is an instruction. */
	confirmed: boolean;
	pinned: boolean;
	/** No links: it applies everywhere. */
	about: MemoryRef[];
	expiresAt: string | null;
	/** The memory this one replaces once it is accepted. */
	replacesId: string | null;
	source: {
		kind?: string;
		threadId?: string;
		roomId?: string;
		personId?: string;
		label?: string;
	};
	createdAt: string;
	updatedAt: string;
	isSample: boolean;
}

export interface SourceStatus {
	id: string;
	label: string;
	mark: string;
	status: "connected" | "needs_permission" | "off";
	lastSync: string | null;
	scope: string;
	volume: string | null;
	permission: string;
	isSample: boolean;
}

export interface WorkspaceMessage {
	/** Source-owned envelope details for reading and searching. */
	subject?: string;
	fromName?: string;
	fromAddress?: string;
	/** Original provider body for rendering only. */
	displayBody?: DisplayBody;
	id: string;
	fromId: string;
	at: string;
	text: string;
	excluded?: boolean;
	isTruncated?: boolean;
	/** Holds forwarded or earlier mail the thread has no copy of; not trimmed as a quoted reply. */
	history?: boolean;
	/** Names on To and Cc, as the source reported them. */
	to?: string[];
	cc?: string[];
	/** Opens the message in Outlook or Teams. */
	webLink?: string;
	/** Files and links attached to an email, described without their bytes. */
	attachments?: SourceAttachment[];
}

/** A message as the assistant receives it in the thread context. */
export interface ContextMessage {
	id: string;
	fromId: string;
	subject?: string;
	fromName?: string;
	fromAddress?: string;
	at: string;
	text: string;
	/** No readable body remains after source cleanup; metadata may still be useful. */
	bodyStatus?: "no_readable_text";
	isTruncated?: boolean;
	/** Names only; a file reaches the assistant only when the owner attaches it. */
	attachments?: string[];
}

export interface WorkspaceStep {
	/** Changed by the owner in this browser session. */
	isUserEdited?: boolean;
	/** Brain made it from the thread; a later summary can reword, close or drop it. */
	isGenerated?: boolean;
	id: string;
	text: string;
	ownerId: string;
	due: string | null;
	status: "open" | "waiting" | "done" | "suggested" | "draft_ready";
	kind: "reply" | "task" | "waiting_on" | "errand" | "approve";
	itemId?: string;
	linkTopicId?: string;
}

interface WorkspaceAsset {
	id: string;
	name: string;
	kind: string;
	size: string;
	source: string;
	by: string;
	when: string;
	isSample: boolean;
	insightId?: string;
	path?: string;
	nativeId?: string;
}

interface WorkspaceDraft {
	id: string;
	to: string;
	cc: string;
	bcc?: string;
	subject: string;
	body: string;
	isSample: boolean;
}

export interface ThreadWorkspace {
	messages: WorkspaceMessage[];
	steps: WorkspaceStep[];
	assets: WorkspaceAsset[];
	drafts: WorkspaceDraft[];
	suggestions: string[];
	sampleChat: {
		id: string;
		role: "user" | "assistant";
		text: string;
		citations?: string[];
		options?: { name: string; meta: string }[];
	}[];
	related: { threadId: string; why: string }[];
	meetings: { title: string; when: string; state: string }[];
}

/**
 * The signed-in person's own Digital Twin: the seeded Collaboration agent, as
 * they see it under their own name and picture.
 */
export interface MainTwin {
	/** Only the studio loads the full images. */
	hasStudio?: boolean;
	/** What the twin is called now: the name its owner gave it, or the server's default. */
	name: string;
	/** The picture its owner chose, as a data address; empty while their Microsoft photo stands in. */
	avatar: string;
	/** The seeded agent every chat with this twin runs on; empty when the server names none. */
	agentId: string;
}

export interface CollaborationState {
	deletedSourceIds?: string[];
	today: string;
	topics: Topic[];
	people: Person[];
	threads: Thread[];
	items: WorkItem[];
	reviews: ReviewEntry[];
	accounts: Account[];
	profile: Profile;
	liveProfile: Profile | null;
	/** Left out with no loaded data, and by a server that predates it. */
	mainTwin?: MainTwin;
	settings: Settings;
	rules: Rule[];
	sources: SourceStatus[];
	workspaces: Record<string, ThreadWorkspace>;
	/** Active and suggested memories; dismissed ones stay until the next read. */
	memories: Memory[];
	openThreadIds: string[];
	sequence: number;
}

/** Commands contain UI intent and updates received from the backend. */
export type CollaborationCommand =
	| {
			type: "records.loaded";
			items: WorkItem[];
			topics: Topic[];
			people: Person[];
			threads: Thread[];
			memories: Memory[];
			workspaces: Record<string, ThreadWorkspace>;
	  }
	| {
			type: "live.refresh";
			updates: Pick<
				CollaborationState,
				"threads" | "workspaces" | "items"
			> & {
				/** Every active and suggested memory on the server, when the read included them. */
				memories?: Memory[];
				/** Changed locally while the read was in flight: the local copy wins this round. */
				keepItemIds?: string[];
				keepThreadIds?: string[];
				keepMemoryIds?: string[];
				/** Steps added or changed locally after the read was sent: the local copy wins this round. */
				keepStepIds?: string[];
			};
	  }
	| {
			/** Brain's summary and the thread's steps, as the server holds them after a summary run. */
			type: "thread.insights";
			threadId: string;
			summary: string;
			summaryAt?: string;
			summaryCurrent: boolean;
			steps: WorkspaceStep[];
			/** Steps added or changed locally after the read was sent: the local copy wins this round. */
			keepStepIds?: string[];
	  }
	| { type: "source.deleted"; sourceId: string }
	| { type: "session.create"; sessionId: string }
	| { type: "topic.save"; topic: Partial<Topic> & { name?: string } }
	| {
			type: "topic.server";
			/** A topic made outside this page, such as by the assistant; added only when the page lacks it. */
			topic: Topic;
	  }
	| { type: "topic.merge"; sourceId: string; targetId: string }
	| { type: "topic.delete"; topicId: string }
	| {
			type: "topic.person";
			topicId: string;
			personId: string;
			state: PersonState;
			role?: string;
			/** Omitted keeps a member's topic VIP; any state but member clears it. */
			vip?: boolean;
	  }
	| {
			type: "thread.link";
			threadId: string;
			topicId: string;
			operation: "add" | "confirm" | "remove" | "primary";
	  }
	| {
			type: "thread.participant";
			threadId: string;
			personId: string;
			included: boolean;
	  }
	| { type: "thread.mute"; threadId: string; muted: boolean }
	| { type: "thread.notAutomated"; threadId: string; notAutomated: boolean }
	| {
			type: "person.save";
			personId: string;
			changes: Partial<Omit<Person, "id" | "isSample">>;
	  }
	| {
			type: "item.update";
			itemId: string;
			changes: Partial<
				Pick<
					WorkItem,
					| "status"
					| "closedReason"
					| "priority"
					| "title"
					| "snoozeUntil"
					| "suggested"
				>
			>;
	  }
	| { type: "item.create"; threadId: string; text: string; ownerId?: string }
	| {
			type: "review.resolve";
			reviewId: string;
			decision: "accept" | "dismiss" | "both" | "merge";
			targetTopicId?: string;
	  }
	| {
			type: "profile.save";
			changes: Partial<Profile>;
			target?: "sample" | "live";
	  }
	| { type: "review.reopen"; reviewId: string }
	| { type: "settings.save"; changes: Partial<Settings> }
	| { type: "rule.add"; rule: Omit<Rule, "id" | "createdBy" | "createdAt"> }
	| { type: "rule.remove"; ruleId: string }
	| {
			type: "workspace.step";
			threadId: string;
			operation: "save" | "remove";
			step: Partial<WorkspaceStep> & { id?: string };
	  }
	| {
			/** Adds a memory (no id or an unknown one) or changes the fields passed; the owner's save confirms it. */
			type: "memory.save";
			memory: Partial<Omit<Memory, "origin" | "confirmed" | "state">> & {
				id?: string;
			};
	  }
	| { type: "memory.delete"; memoryId: string }
	| { type: "memory.clear" }
	| {
			type: "memory.resolve";
			memoryId: string;
			action: "accept" | "confirm" | "dismiss" | "restore" | "reopen";
	  }
	| {
			/** What the server returned for a memory action made outside the saver (the chat card). */
			type: "memory.server";
			memories?: Memory[];
			removedIds?: string[];
	  }
	| { type: "workspace.open" | "workspace.close"; threadId: string }
	| {
			type: "source.import";
			thread: Thread;
			people: Person[];
			workspace?: Partial<ThreadWorkspace>;
			item?: WorkItem;
	  }
	| { type: "source.status"; source: SourceStatus }
	| { type: "live-profile.set"; profile: Profile | null }
	| {
			/** The style as the server holds it after learning, which the saver must not write back. */
			type: "profile.style.server";
			style: ProfileStyle;
	  }
	| {
			/** The person's own Digital Twin as the server holds it after a save, which nothing writes back. */
			type: "main-twin.server";
			mainTwin: MainTwin;
	  }
	| { type: "snooze.expire" };

export interface ThreadContext {
	threadId: string;
	subject?: string;
	channel?: Channel;
	isSample: boolean;
	profile: Profile | null;
	topics: {
		id: string;
		name: string;
		description: string;
		/** The topic's account, for memories about the account. */
		account?: { id: string; name: string };
	}[];
	participants: { personId: string; name: string; included: boolean }[];
	messages: ContextMessage[];
	/** Left out by an exclusion or a rule. */
	hiddenCount: number;
	/** Allowed, but no text once quoted replies are removed (an invite or an image, say). */
	emptyIds: string[];
	revision: string;
}
