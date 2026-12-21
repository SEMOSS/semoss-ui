import type { ConnectorSavedFile } from "@semoss/connectors";
import { uploadProjectImage } from "@semoss/sdk";
import {
	buildEditWorkspacePixel,
	type FileItem,
	getFileExplorerAdapter,
	type MCPConfig,
	toAgentFormValues,
} from "@semoss/shared";
import { z } from "@semoss/ui/next";
import { isSameArray } from "@semoss/utility/array";
import { decodeBase64ToBytes } from "@semoss/utility/encoding";
import { sanitizeFileNameStem } from "@semoss/utility/file";
import { tryParseJson } from "@semoss/utility/json";
import {
	projectListSchema,
	toWorkspaceAgent,
	type WorkspaceAgent,
	workspacePayloadSchema,
} from "@/features/agents/api/agent-schemas";
import { getAgent } from "@/features/agents/api/get-agent";
import { callPixel, type InsightActions, pixel } from "@/lib/pixel";
import { setTwinPersona } from "../persona/api/persona";
import {
	ARCHETYPE_NONE,
	type TwinArchetype,
	type TwinArchetypeChoice,
	toArchetype,
} from "./twin-archetype";

/**
 * The folder of a twin's project that holds what it knows. It is the agent
 * files folder: the one part of the project a chat reads, and that the people
 * the twin is shared with may read.
 */
export const TWIN_FILES_PATH = "/public";

// Which item each copy in the twin came from, by the copy's path, so a list of the owner's emails, chats or
// files can mark what the twin already holds. It sits beside the files folder, not in it: a chat reads only
// that folder, and so do the people the twin is shared with.
const TWIN_SOURCES_FILE = "twin-sources.json";
const TWIN_SOURCES_PATH = `/${TWIN_SOURCES_FILE}`;
const twinSourcesSchema = z.record(z.string(), z.string());

// The note an owner writes about themself. It is a copy like any other: the twin reads it with the rest, the
// people it is shared with can open it, and its owner can also edit it under Files.
const TWIN_NOTE_FILE = "About me.md";
const TWIN_NOTE_PATH = `${TWIN_FILES_PATH}/${TWIN_NOTE_FILE}`;
/** The most an owner's note about themself can hold. */
export const TWIN_NOTE_MAX_LENGTH = 8000;

/** A Digital Twin as the lists show it. */
export interface DigitalTwin {
	id: string;
	name: string;
	/** The person the twin represents, when their display name is known. */
	ownerName?: string;
	/** What kind of role the persona is, when its owner chose one. */
	archetype?: TwinArchetype;
}

/** What an owner sets on their twin. */
export interface TwinProfile {
	name: string;
	instructions: string;
	/** The twin's opening message; empty for none. */
	greeting: string;
	/** The owner's note about themself, which the twin reads with its copies; empty for none. */
	about: string;
	/** Ids from the owner's skill catalog. */
	skills: string[];
	toolboxes: Pick<MCPConfig, "id" | "name" | "type">[];
	/** A new image to upload; without one the twin keeps the image it has. */
	image?: File | null;
	/** Whether the twin answers with its owner's persona. It does until they switch it off, and it means nothing for someone who has none. */
	usePersona: boolean;
	/** The role the persona is a tag for; "none" for no role. */
	archetype: TwinArchetypeChoice;
}

type WorkspaceProfile = Omit<
	TwinProfile,
	"image" | "about" | "usePersona" | "archetype"
>;

/** The last acknowledged writes for one editor. A null value needs reconciliation after a failure. */
export interface TwinProfileCheckpoint {
	profile: Partial<WorkspaceProfile> | null;
	/** Leave absent when the owner’s note could not be read. */
	about?: string | null;
	/** Leave absent when the owner’s persona is unavailable. */
	usePersona?: boolean | null;
	/** Leave absent when the archetype is not being saved; null needs reconciliation after a failure. */
	archetype?: TwinArchetypeChoice | null;
	image?: File | null;
	/** A rename updates the workspace and the gallery display name separately. */
	needsDisplayName?: boolean;
}

/**
 * A create that made the twin but could not finish setting it up. The caller
 * finishes `twinId` on retry instead of creating a duplicate.
 */
export class TwinSetupError extends Error {
	readonly twinId: string;

	constructor(
		message: string,
		twinId: string,
		options?: { cause?: unknown },
	) {
		super(message, options);
		this.name = "TwinSetupError";
		this.twinId = twinId;
	}
}

// the server marks a twin with this metadata key; nothing else can set it
const TWIN_FILTER = {
	projectType: "WORKSPACE",
	metaFilters: { digital_twin: ["true"] },
	// only the archetype is read back, for the cards and the Acumen page
	noMeta: false,
	metaKeys: ["persona_archetype"],
};
const MY_TWIN_PIXEL = pixel("MyProjects", {
	...TWIN_FILTER,
	// 1 is owner: the twins this person created and still owns
	effectivePermissions: 1,
	createdByMe: true,
});
const TWINS_PIXEL = pixel("MyProjects", TWIN_FILTER);
const twinListSchema = projectListSchema.element
	.extend({
		digital_twin_owner_name: z.string().nullish(),
		// Personas created before deactivation was supported are active.
		digital_twin_active: z.boolean().default(true),
		persona_archetype: z.string().nullish(),
	})
	.array();
const twinWelcomeSchema = workspacePayloadSchema.extend({
	digital_twin_file_access: z
		.enum(["manage", "add", "read"])
		.optional()
		.catch("read"),
});

// project_name can be a namespace many agents share; the display name is the twin's own
const toTwin = (row: z.infer<typeof twinListSchema>[number]): DigitalTwin => ({
	id: row.project_id,
	name: row.project_display_name?.trim() || row.project_name,
	ownerName: row.digital_twin_owner_name?.trim() || undefined,
	archetype: toArchetype(row.persona_archetype),
});

// a sentence of its own wherever it is put: the server's reasons come with and without a full stop
const reason = (cause: unknown): string =>
	`${(cause instanceof Error ? cause.message : "that did not work").replace(/\.$/, "")}.`;

const twinFiles = (twinId: string) =>
	getFileExplorerAdapter({ type: "APP", app: twinId });

const isFilesFolder = (item: FileItem): boolean =>
	item.type === "directory" && item.name === TWIN_FILES_PATH.slice(1);

/** What is at the top of the twin's project. That folder is always there, so something missing is an answer and not a failed read. */
async function listTwinTop(
	actions: InsightActions,
	twinId: string,
): Promise<FileItem[]> {
	const files = twinFiles(twinId);
	return files.mapEntries(
		await callPixel(
			actions,
			files.browse("/"),
			z.array(
				z.object({
					name: z.string(),
					path: z.string(),
					type: z.string().optional(),
				}),
			),
		),
		"/",
	);
}

// What is still on its way into each twin. A twin's list of sources is read, changed and saved whole, so
// one change at a time per twin.
const TWIN_QUEUES = new Map<string, Promise<unknown>>();

/** Run after everything already queued for the twin, whether or not that worked. */
function queueForTwin<T>(twinId: string, task: () => Promise<T>): Promise<T> {
	const next = (TWIN_QUEUES.get(twinId) ?? Promise.resolve()).then(
		task,
		task,
	);
	TWIN_QUEUES.set(
		twinId,
		next.catch(() => undefined),
	);
	return next;
}

/**
 * Which item each copy came from. Empty when nothing is recorded yet, and when
 * what is recorded cannot be read as a list, which the next copy starts over.
 *
 * @param top - What is at the top of the twin's project, read just before.
 */
async function readTwinSources(
	actions: InsightActions,
	twinId: string,
	top: FileItem[],
): Promise<Record<string, string>> {
	if (!top.some((item) => item.name === TWIN_SOURCES_FILE)) return {};
	const content = await callPixel(
		actions,
		twinFiles(twinId).read(TWIN_SOURCES_PATH),
		z.unknown(),
	);
	// a file's contents come as text; a list already read out of it is taken as it is
	const sources = twinSourcesSchema.safeParse(
		typeof content === "string" ? tryParseJson(content) : content,
	);
	return sources.success ? sources.data : {};
}

/**
 * Which item the twin's record names for each copy, by the copy's path as the
 * record writes it (no leading slash). Empty when nothing is recorded, and
 * when the record cannot be read. Read at once, not after what is on its way
 * into the twin: it answers whether a copy that is already there is still
 * what it was, which must not wait behind a pass of the index.
 */
export async function readTwinRecord(
	actions: InsightActions,
	twinId: string,
): Promise<Record<string, string>> {
	return readTwinSources(actions, twinId, await listTwinTop(actions, twinId));
}

// the entry that names the drive a copied file is in, by the file's id
const DRIVE_ENTRY = "drive:";

/**
 * The record without the copies that are gone, and without a drive whose last
 * copy went with them. A file that later takes a removed copy's name would
 * otherwise be taken for that copy, and updated from or removed with an item
 * it never came from.
 *
 * @param listed - Every file under the twin's files folder, as the record names paths.
 * @returns The record to save, or null when it holds nothing to drop.
 */
function withoutGoneCopies(
	sources: Record<string, string>,
	listed: ReadonlySet<string>,
): Record<string, string> | null {
	const copies = Object.entries(sources).filter(
		([path]) => !path.startsWith(DRIVE_ENTRY) && listed.has(path),
	);
	const keys = new Set(copies.map(([, key]) => key));
	const kept = Object.entries(sources).filter(([path]) =>
		path.startsWith(DRIVE_ENTRY)
			? keys.has(path.slice(DRIVE_ENTRY.length))
			: listed.has(path),
	);
	return kept.length === Object.keys(sources).length
		? null
		: Object.fromEntries(kept);
}

/** Only the owner's list includes inactive personas, so they can be reactivated. */
export async function listMyTwins(
	actions: InsightActions,
): Promise<{ mine: DigitalTwin[]; inactive: DigitalTwin[] }> {
	const rows = await callPixel(actions, MY_TWIN_PIXEL, twinListSchema);
	const mine: DigitalTwin[] = [];
	const inactive: DigitalTwin[] = [];
	for (const row of rows) {
		(row.digital_twin_active ? mine : inactive).push(toTwin(row));
	}
	return { mine, inactive };
}

/** An owned twin by id; older links without an id work only when there is at most one. */
export async function getMyTwin(
	actions: InsightActions,
	twinId?: string,
): Promise<DigitalTwin | null> {
	const { mine: twins } = await listMyTwins(actions);
	if (twinId !== undefined) {
		const twin = twins.find((entry) => entry.id === twinId);
		if (!twin)
			throw new Error(
				"This persona is unavailable or is not yours to manage.",
			);
		return twin;
	}
	if (twins.length > 1) {
		throw new Error(
			"You share more than one persona. Go back to Personas and choose one.",
		);
	}
	return twins[0] ?? null;
}

/** The signed-in person's own twin with its full configuration, or null when they have none. */
export async function getMyTwinAgent(actions: InsightActions, twinId?: string) {
	const twin = await getMyTwin(actions, twinId);
	if (!twin) return null;
	// the archetype is metadata of the list row; the workspace itself does not carry it
	return { ...(await getAgent(actions, twin.id)), archetype: twin.archetype };
}

/**
 * Read an accessible twin, the file changes its owner can request in chat,
 * and whose twin it is, when the server can tell.
 */
export async function getTwinChatWelcome(
	actions: InsightActions,
	twinId: string,
): Promise<{
	agent: WorkspaceAgent;
	fileAccess: "manage" | "add" | "read";
	ownerName?: string;
}> {
	if (!twinId.trim()) throw new Error("The link names no persona.");
	const [payload, ownerName] = await Promise.all([
		callPixel(
			actions,
			pixel("GetWorkspace", {
				workspaceId: twinId,
				includeDigitalTwinFileAccess: true,
			}),
			twinWelcomeSchema,
		),
		// only the list names a twin's owner; the chat opens without the name
		callPixel(
			actions,
			pixel("MyProjects", { ...TWIN_FILTER, project: twinId, limit: 1 }),
			twinListSchema,
		).then(
			(rows) =>
				rows.map(toTwin).find((twin) => twin.id === twinId)?.ownerName,
			() => undefined,
		),
	]);
	const agent = toWorkspaceAgent(payload);
	if (payload.digital_twin_file_access !== undefined)
		return {
			agent,
			fileAccess: payload.digital_twin_file_access,
			ownerName,
		};

	// Servers predating the capability can only add copies in an owner's chat.
	try {
		const mine = await callPixel(
			actions,
			pixel("MyProjects", {
				...TWIN_FILTER,
				project: twinId,
				createdByMe: true,
				effectivePermissions: [1, 2],
				limit: 1,
			}),
			projectListSchema,
		);
		return {
			agent,
			fileAccess: mine.some((row) => row.project_id === twinId)
				? "add"
				: "read",
			ownerName,
		};
	} catch {
		// An unavailable ownership check leaves the accessible chat in read mode.
		return { agent, fileAccess: "read", ownerName };
	}
}

/** Separate inactive personas from both lists used for chatting and sharing. */
export async function listTwins(actions: InsightActions): Promise<{
	mine: DigitalTwin[];
	inactive: DigitalTwin[];
	shared: DigitalTwin[];
}> {
	const [{ mine, inactive }, all] = await Promise.all([
		listMyTwins(actions),
		callPixel(actions, TWINS_PIXEL, twinListSchema),
	]);
	const mineIds = new Set([...mine, ...inactive].map((twin) => twin.id));
	return {
		mine,
		inactive,
		shared: all
			.filter(
				(row) =>
					row.digital_twin_active && !mineIds.has(row.project_id),
			)
			.map(toTwin),
	};
}

/**
 * Save the fields the form shows over the twin's whole configuration, so
 * what the form does not show (model, limits, knowledge, hooks) is kept.
 */
export async function saveTwinProfile(
	actions: InsightActions,
	twinId: string,
	profile: WorkspaceProfile,
): Promise<void> {
	await saveWorkspaceChanges(actions, twinId, profile, { profile: null });
}

/** EditWorkspace replaces the configuration. Overlay just the owner's edits on its current values. */
async function saveWorkspaceChanges(
	actions: InsightActions,
	twinId: string,
	profile: WorkspaceProfile,
	saved: TwinProfileCheckpoint,
): Promise<boolean> {
	const previous = saved.profile;
	const changes: Partial<WorkspaceProfile> = {};
	for (const key of ["name", "instructions", "greeting"] as const) {
		if (profile[key] !== previous?.[key]) changes[key] = profile[key];
	}
	if (!previous?.skills || !isSameArray(profile.skills, previous.skills)) {
		changes.skills = profile.skills;
	}
	if (
		profile.toolboxes.length !== previous?.toolboxes?.length ||
		profile.toolboxes.some(({ id, name, type }, index) => {
			const other = previous?.toolboxes?.[index];
			return (
				!other ||
				id !== other.id ||
				name !== other.name ||
				type !== other.type
			);
		})
	) {
		changes.toolboxes = profile.toolboxes;
	}
	const changed = Object.keys(changes) as (keyof WorkspaceProfile)[];
	if (changed.length) {
		const agent = await getAgent(actions, twinId);
		const current = toAgentFormValues(agent);
		if (
			changes.name !== undefined &&
			(changes.name !== agent.name || previous !== null)
		) {
			saved.needsDisplayName = true;
		}
		try {
			await callPixel(
				actions,
				buildEditWorkspacePixel(twinId, {
					...current,
					...changes,
					greetingEnabled:
						changes.greeting === undefined
							? current.greetingEnabled
							: Boolean(changes.greeting),
					skills:
						changes.skills?.map((id) => ({ id, name: id })) ??
						current.skills,
				}),
				z.unknown(),
			);
		} catch (cause) {
			// A lost reply may already have applied any attempted field.
			saved.profile = { ...previous };
			for (const key of changed) delete saved.profile[key];
			throw cause;
		}
		saved.profile = { ...previous, ...changes };
	}
	if (saved.needsDisplayName) {
		await callPixel(
			actions,
			pixel("SetProjectDisplayName", {
				project: twinId,
				name: `<encode>${profile.name}</encode>`,
			}),
			z.unknown(),
		);
		saved.needsDisplayName = false;
		return true;
	}
	return changed.length > 0;
}

/**
 * The note the twin's owner wrote about themself; empty when there is none.
 *
 * @throws when the twin's files could not be read, so a note that is there is
 * never taken for none and then saved over.
 */
export async function readTwinNote(
	actions: InsightActions,
	twinId: string,
): Promise<string> {
	const files = twinFiles(twinId);
	// looked for before it is read: a file that is not there is an answer, a read that fails is not
	if (!(await listTwinTop(actions, twinId)).some(isFilesFolder)) return "";
	const held = files.mapEntries(
		await callPixel(actions, files.browse(TWIN_FILES_PATH), z.unknown()),
		TWIN_FILES_PATH,
	);
	const isHeld = held.some(
		(item) => item.type !== "directory" && item.name === TWIN_NOTE_FILE,
	);
	return isHeld
		? callPixel(actions, files.read(TWIN_NOTE_PATH), z.string())
		: "";
}

/**
 * Save the owner's note about themself over the one the twin holds, after
 * what is already on its way into the twin. An empty note takes the file away.
 */
export function saveTwinNote(
	actions: InsightActions,
	twinId: string,
	note: string,
): Promise<void> {
	return queueForTwin(twinId, async () => {
		await callPixel(
			actions,
			note.trim()
				? // built here and not by the files adapter, which puts the text between <encode> tags as it
					// is: a note can say anything, those tags too
					pixel("SaveAppAssets", {
						project: twinId,
						filePath: TWIN_NOTE_PATH,
						content: note,
					})
				: twinFiles(twinId).remove(TWIN_NOTE_PATH),
			z.unknown(),
		);
	});
}

/**
 * Save an existing twin: its profile, then its owner's note and whether it
 * uses their persona when either changed, then a newly chosen image.
 *
 * @param savedAbout - The note the twin holds, as it was last read or saved.
 * Left out when that is not known, and the note is then left as it is.
 * @param savedUsePersona - Whether the twin uses its owner's persona, as last
 * read or saved. Left out when that is not known or they have none, and it is
 * then left as it is.
 */
export async function saveTwin(
	actions: InsightActions,
	twinId: string,
	profile: TwinProfile,
	savedAbout?: string,
	savedUsePersona?: boolean,
): Promise<void> {
	await saveTwinChanges(actions, twinId, profile, {
		profile: null,
		about: savedAbout,
		usePersona: savedUsePersona,
	});
}

/** Set a persona's archetype, or clear it with "none". */
export async function setTwinArchetype(
	actions: InsightActions,
	twinId: string,
	archetype: TwinArchetypeChoice,
): Promise<void> {
	await callPixel(
		actions,
		pixel("WorkSetTwinArchetype", {
			project: twinId,
			archetype: archetype === ARCHETYPE_NONE ? "" : archetype,
		}),
		z.unknown(),
	);
}

/** Save a validated snapshot, recording each successful resource before starting the next one. */
export async function saveTwinChanges(
	actions: InsightActions,
	twinId: string,
	{ image, about, usePersona, archetype, ...profile }: TwinProfile,
	saved: TwinProfileCheckpoint,
): Promise<void> {
	let hasSaved = await saveWorkspaceChanges(actions, twinId, profile, saved);
	// an unchanged note is not written again: its owner may have edited the file under Files since
	if (
		saved.about !== undefined &&
		about !== saved.about &&
		(saved.about === null || about.trim() || saved.about.trim())
	) {
		try {
			// Deleting a missing file fails. A previous delete may have landed before its reply was lost.
			if (
				saved.about !== null ||
				about.trim() ||
				(await readTwinNote(actions, twinId))
			) {
				await saveTwinNote(actions, twinId, about);
			}
			saved.about = about;
			hasSaved = true;
		} catch (cause) {
			saved.about = null;
			throw new Error(
				`${hasSaved ? "Your changes were saved, but your note could not be" : "Your note could not be saved"}: ${reason(cause)}`,
				{ cause },
			);
		}
	}
	if (saved.usePersona !== undefined && usePersona !== saved.usePersona) {
		try {
			await setTwinPersona(actions, twinId, usePersona);
			saved.usePersona = usePersona;
			hasSaved = true;
		} catch (cause) {
			saved.usePersona = null;
			throw new Error(
				`${hasSaved ? "Your changes were saved, but your" : "Your"} style could not be switched ${usePersona ? "on" : "off"} for it: ${reason(cause)}`,
				{ cause },
			);
		}
	}
	if (saved.archetype !== undefined && archetype !== saved.archetype) {
		try {
			await setTwinArchetype(actions, twinId, archetype);
			saved.archetype = archetype;
			hasSaved = true;
		} catch (cause) {
			saved.archetype = null;
			throw new Error(
				`${hasSaved ? "Your changes were saved, but the" : "The"} archetype could not be saved: ${reason(cause)}`,
				{ cause },
			);
		}
	}
	if (!image || image === saved.image) return;
	try {
		await uploadProjectImage(twinId, image);
		saved.image = image;
	} catch (cause) {
		saved.image = null;
		throw new Error(
			`${hasSaved ? "Your changes were saved, but the" : "The"} image could not be uploaded: ${reason(cause)}`,
			{ cause },
		);
	}
}

/** A generated avatar option: the file a save uploads, and an address to show it from. */
export interface TwinAvatarOption {
	file: File;
	url: string;
}

const avatarSchema = z.object({
	needsDescription: z.boolean().optional(),
	image: z.string().min(1).optional(),
});

/**
 * Ask the server for one avatar option: a cartoon character drawn with the
 * owner's Microsoft profile photo as a rough reference, or from `description`
 * when one is given. The server picks the image model, and nothing is saved
 * until the twin is.
 *
 * @param description - How the avatar should look; left out to use the photo.
 * @param variant - Which look to draw, as any whole number: the server counts
 * it round the looks it has, so three numbers in a row are three different looks.
 * @param studio - Expression and optional bare image reference for the personal avatar studio.
 * @returns The option, or null when the owner has no photo and gave no description.
 */
// shortcut: each option is one ordinary request, so a picture slower than the load balancer allows fails; run it as a pixel job (actions.runAsync and polling) if that shows up
export async function generateTwinAvatar(
	actions: InsightActions,
	description?: string,
	variant?: number,
	studio?: { stage: "headshot" | "body"; mood: string; reference?: string },
): Promise<TwinAvatarOption | null> {
	const statement = pixel("WorkGenerateTwinAvatar", {
		description,
		variant,
		...studio,
	});
	const answer = await callPixel(
		actions,
		studio ? `META | ${statement}` : statement,
		avatarSchema,
	);
	if (!answer.image) {
		if (answer.needsDescription) return null;
		throw new Error("The server did not return a picture.");
	}
	return {
		// the server always answers with a PNG, a type the image upload takes
		file: new File([decodeBase64ToBytes(answer.image)], "avatar.png", {
			type: "image/png",
		}),
		url: `data:image/png;base64,${answer.image}`,
	};
}

/**
 * Something in the page's files that can be copied into a twin: an email,
 * Teams chat or drive file a viewer saved there, or a file uploaded there.
 */
export interface TwinSource {
	/** Where the file is, relative to the insight's folder. */
	path: string;
	/** The file's name, which its copy in the twin keeps. */
	name: string;
	/** The viewer that saved it; left out for a file uploaded from the owner's computer. */
	service?: ConnectorSavedFile["service"];
	/** What that viewer knows the item by, so its list can mark it; an upload has none. */
	itemKey?: string;
	/** The drive a drive file was saved from, when its viewer knew it, so the file can be read again later. */
	driveId?: string;
}

/** A copy made in a twin. */
export interface TwinCopy {
	/** The path the copy was written to, inside the twin's project. */
	path: string;
	/**
	 * Why the item it came from could not be recorded, when it could not. The
	 * copy is in the twin all the same; the owner's list stops marking it
	 * once the page is read again.
	 */
	recordError?: string;
	/** How many bytes the copy holds, where the server says. */
	size?: number;
}

/** File usage in bytes and the optional limit enforced by the server. */
export interface TwinStorage {
	/** What its files hold. */
	used: number;
	/** The most they may hold, or null for unlimited storage. */
	max: number | null;
}

/** A document in a twin. */
export interface TwinFile extends FileItem {
	/** How many bytes it holds; left out where the server did not count it. */
	size?: number;
}

/** The root profile note is cleared from Profile, separately from document copies. */
export function canDeleteTwinFile(file: TwinFile): boolean {
	return (
		file.type !== "directory" &&
		file.path.toLowerCase() !== `/${TWIN_NOTE_FILE.toLowerCase()}`
	);
}

/** Remove one library copy and its index and source entries in order with pending copies. */
export function deleteTwinFile(
	actions: InsightActions,
	twinId: string,
	file: TwinFile,
): Promise<void> {
	return queueForTwin(twinId, async () => {
		const path = `agent:${file.path}`;
		await callPixel(
			actions,
			pixel("WorkDeleteTwinFile", { project: twinId, path }),
			z.object({ file: z.literal(path) }),
		);
	});
}

/** What a twin holds, as the page that fills it needs it. */
export interface TwinHoldings {
	/** Whether its files folder is there; a twin whose setup stopped early has none. */
	hasFolder: boolean;
	/** Documents the twin can answer from, with paths relative to its files folder. */
	files: TwinFile[];
	/** The items it holds a copy of, by what their viewer knows them by. */
	itemKeys: ReadonlySet<string>;
	/** How full it is; left out when the server could not say, which stops nothing else. */
	storage?: TwinStorage;
}

/** What creating a twin does, one server step after another. */
export type TwinSetupStep =
	| "twin"
	| "folder"
	| "greeting"
	| "image"
	| "note"
	| "persona"
	| "archetype"
	| "knowledge";

/**
 * The steps creating this profile takes, in the order they run: the agent,
 * its files folder, then its greeting, its image and its owner's note when it
 * has them, none of which the create call takes, then switching its owner's
 * persona off for it when they chose that, then its archetype when they chose
 * one, then the copies of what the owner chose.
 */
export function twinSetupSteps(
	profile: TwinProfile,
	knowledge: TwinSource[] = [],
): TwinSetupStep[] {
	return [
		"twin",
		"folder",
		...(profile.greeting ? (["greeting"] as const) : []),
		...(profile.image ? (["image"] as const) : []),
		...(profile.about.trim() ? (["note"] as const) : []),
		// a new twin uses its owner's persona, so only switching it off is a step
		...(profile.usePersona ? [] : (["persona"] as const)),
		...(profile.archetype === ARCHETYPE_NONE
			? []
			: (["archetype"] as const)),
		...(knowledge.length ? (["knowledge"] as const) : []),
	];
}

interface TwinCreateOptions {
	/** What the owner chose for the twin to know, already saved in the page's files. */
	knowledge?: TwinSource[];
	/**
	 * Told as each step starts. The step is not over before what this returns
	 * settles, so a screen can keep each one up long enough to read.
	 */
	onStep?: (step: TwinSetupStep) => void | Promise<void>;
	/** Told as each of `knowledge` is copied; the next copy waits for what this returns. */
	onCopied?: (source: TwinSource) => void | Promise<void>;
}

/**
 * Create the owner's twin, running {@link twinSetupSteps} in order.
 *
 * @returns The new twin's id.
 * @throws {TwinSetupError} when the twin was made and a later step failed.
 */
export async function createTwin(
	actions: InsightActions,
	profile: TwinProfile,
	{ knowledge = [], onStep, onCopied }: TwinCreateOptions = {},
): Promise<string> {
	// the work and the caller's pause run together, so a slow step is not made slower
	const during = async <T>(
		step: TwinSetupStep,
		run: () => Promise<T>,
	): Promise<T> => (await Promise.all([run(), onStep?.(step)]))[0];
	const twinId = await during("twin", () =>
		callPixel(
			actions,
			pixel("AddDigitalTwin", {
				name: profile.name,
				systemPrompt: profile.instructions,
				mcp: profile.toolboxes.map(({ id, name, type }) => ({
					id,
					name,
					type,
				})),
				skills: profile.skills,
			}),
			z.string().min(1),
		),
	);
	const setUp: Record<
		Exclude<TwinSetupStep, "twin">,
		{ failure: string; run: () => Promise<unknown> }
	> = {
		folder: {
			failure: "its files folder could not be made",
			// once only: asked again, the server makes a numbered folder beside the first
			run: () => createTwinFolder(actions, twinId),
		},
		greeting: {
			failure: "its greeting could not be saved",
			run: () => saveTwinProfile(actions, twinId, profile),
		},
		image: {
			failure: "its image could not be uploaded",
			run: async () => {
				if (profile.image)
					await uploadProjectImage(twinId, profile.image);
			},
		},
		note: {
			failure: "your note could not be saved",
			run: () => saveTwinNote(actions, twinId, profile.about),
		},
		persona: {
			failure: "your style could not be switched off for it",
			run: () => setTwinPersona(actions, twinId, false),
		},
		archetype: {
			failure: "its archetype could not be saved",
			run: () => setTwinArchetype(actions, twinId, profile.archetype),
		},
		knowledge: {
			failure: "not everything you chose could be added",
			run: () => addTwinKnowledge(actions, twinId, knowledge, onCopied),
		},
	};
	for (const step of twinSetupSteps(profile, knowledge)) {
		if (step === "twin") continue;
		try {
			await during(step, setUp[step].run);
		} catch (cause) {
			throw new TwinSetupError(
				`The new persona was created, but ${setUp[step].failure}: ${reason(cause)}`,
				twinId,
				{ cause },
			);
		}
	}
	return twinId;
}

/** Pause or resume an owned persona without removing its files or sharing settings. */
export async function setPersonaActive(
	actions: InsightActions,
	twinId: string,
	active: boolean,
): Promise<void> {
	await callPixel(
		actions,
		pixel("WorkSetPersonaActive", { project: twinId, active }),
		z.object({ project: z.literal(twinId), active: z.literal(active) }),
	);
}

/**
 * Tell people a twin was shared with them, in an email from the owner's own
 * Outlook. One person gets a letter to themself; several are hidden from each
 * other, since who a twin is shared with is its owner's to know.
 *
 * @param emails - Who to tell; at least one.
 * @throws when Outlook did not send it, such as when it is not connected.
 */
export async function sendTwinNote(
	actions: InsightActions,
	emails: string[],
	subject: string,
	body: string,
): Promise<void> {
	await callPixel(
		actions,
		pixel("MicrosoftOutlookSendMail", {
			...(emails.length === 1 ? { to: emails } : { bcc: emails }),
			subject,
			body,
		}),
		z.object({ sent: z.literal(true) }),
	);
}

/** Whether the twin's files folder is there; a twin whose setup stopped early has none. */
export async function hasTwinFolder(
	actions: InsightActions,
	twinId: string,
): Promise<boolean> {
	return (await listTwinTop(actions, twinId)).some(isFilesFolder);
}

/**
 * List the documents in the twin, including uploads and older copies. A saved
 * source item is marked only when its recorded copy still exists.
 */
export function readTwinHoldings(
	actions: InsightActions,
	twinId: string,
): Promise<TwinHoldings> {
	// after the copies still on their way, so what they record is read too
	return queueForTwin(twinId, async () => {
		const [top, measure] = await Promise.all([
			listTwinTop(actions, twinId),
			// never fails the read: a page that cannot say how full the twin is still lists and fills it. The catch
			// names what it gives: left to be inferred, this package's loose null checks make the whole answer `any`.
			callPixel(
				actions,
				pixel("WorkMeasureTwinFiles", { project: twinId }),
				z.object({
					used: z.number().nonnegative(),
					max: z
						.number()
						.positive()
						.or(z.literal(-1).transform(() => null)),
					// the bytes of each file, by its path inside the files folder
					files: z.record(z.string(), z.number()).optional(),
				}),
			).catch((): undefined => undefined),
		]);
		const storage = measure && { used: measure.used, max: measure.max };
		// a Map, so a file named as something every object has ("constructor") is not given that for a size
		const sizes = new Map(measure?.files && Object.entries(measure.files));
		const hasFolder = top.some(isFilesFolder);
		const files: TwinFile[] = [];
		const itemKeys = new Set<string>();
		if (!hasFolder) return { hasFolder, files, itemKeys, storage };
		const [sources, found] = await Promise.all([
			readTwinSources(actions, twinId, top),
			callPixel(
				actions,
				pixel("SearchAppAssets", {
					project: twinId,
					filePath: TWIN_FILES_PATH,
					search: ".",
					options: ["regex"],
				}),
				z.array(
					z.object({
						path: z.string(),
						type: z.string().optional(),
						lastModified: z.string().nullish(),
					}),
				),
			),
		]);
		for (const item of found) {
			const fullPath = `/${item.path.replace(/^\/+/, "")}`;
			if (
				item.type === "directory" ||
				!fullPath.startsWith(`${TWIN_FILES_PATH}/`)
			)
				continue;
			const path = fullPath.slice(TWIN_FILES_PATH.length);
			const name = path.slice(path.lastIndexOf("/") + 1);
			// Skip the reserved names excluded by the runtime's AgentFilesIndex.
			if (
				!name ||
				path.includes("/.") ||
				name === "placeholder.txt" ||
				path === "/agent-files-index.json"
			)
				continue;
			files.push({
				name,
				path,
				lastModified: item.lastModified ?? undefined,
				size: sizes.get(path.slice(1)),
			});
			const key = sources[fullPath.slice(1)];
			if (key) itemKeys.add(key);
		}
		// A copy removed since, in Files here or anywhere else, leaves its record entry behind: dropped now.
		// Never from a listing that holds no file at all, which may be one that failed. What is listed is right
		// either way, so a record that cannot be saved is left for the next read.
		const listed = new Set(
			found
				.filter((item) => item.type !== "directory")
				.map((item) => item.path.replace(/^\/+/, "")),
		);
		const tidied = listed.size > 0 && withoutGoneCopies(sources, listed);
		if (tidied)
			await callPixel(
				actions,
				twinFiles(twinId).save(
					TWIN_SOURCES_PATH,
					JSON.stringify(tidied),
				),
				z.unknown(),
			).catch(() => undefined);
		return { hasFolder, files, itemKeys, storage };
	});
}

/** Which part of a twin's knowledge a shared document belongs to, by its folder. */
export type SharedTwinFolder = "emails" | "meetings" | "teams-chats" | "files";

/** A document a twin shares, as someone it is shared with sees it. */
export interface SharedTwinDocument {
	name: string;
	/** Where a chat with the twin reads it, such as agent:/emails/Thread.md. */
	agentPath: string;
	folder: SharedTwinFolder;
	/** When it last changed; undefined when the server gave no usable date. */
	modified?: Date;
}

/**
 * The documents a twin shares, for someone it is shared with. Reads only the
 * twin's public folder, which a view-only user may read, so unlike
 * {@link readTwinHoldings} it never touches the owner's records.
 *
 * @returns Newest first, without the bookkeeping the runtime leaves out of a chat's list.
 */
export async function listSharedTwinDocuments(
	actions: InsightActions,
	twinId: string,
): Promise<SharedTwinDocument[]> {
	const found = await callPixel(
		actions,
		pixel("SearchAppAssets", {
			project: twinId,
			filePath: TWIN_FILES_PATH,
			search: ".",
			options: ["regex"],
		}),
		z.array(
			z.object({
				path: z.string(),
				type: z.string().optional(),
				lastModified: z.string().nullish(),
			}),
		),
	);
	const documents: SharedTwinDocument[] = [];
	for (const item of found) {
		const fullPath = `/${item.path.replace(/^\/+/, "")}`;
		if (
			item.type === "directory" ||
			!fullPath.startsWith(`${TWIN_FILES_PATH}/`)
		)
			continue;
		const path = fullPath.slice(TWIN_FILES_PATH.length);
		const name = path.slice(path.lastIndexOf("/") + 1);
		// the names the runtime's AgentFilesIndex leaves out of a chat's list
		if (
			!name ||
			path.includes("/.") ||
			name === "placeholder.txt" ||
			path === "/agent-files-index.json"
		)
			continue;
		const root = path.slice(1).split("/")[0];
		const folder: SharedTwinFolder =
			root === "emails" || root === "meetings" || root === "teams-chats"
				? root
				: "files";
		// SearchAppAssets sends wall time in the insight's timezone, without a UTC offset.
		const time = item.lastModified
			? Date.parse(
					item.lastModified.replace(
						/^(\d{2})\/(\d{2})\/(\d{4}) /,
						"$3-$1-$2T",
					),
				)
			: Number.NaN;
		documents.push({
			name,
			agentPath: `agent:${path}`,
			folder,
			modified: Number.isFinite(time) ? new Date(time) : undefined,
		});
	}
	return documents.sort(
		(a, b) =>
			(b.modified?.getTime() ?? 0) - (a.modified?.getTime() ?? 0) ||
			a.agentPath.localeCompare(b.agentPath),
	);
}

const twinIndexSchema = z.object({
	described: z.number(),
	remaining: z.number(),
});
// the server describes about a dozen files a pass, so this covers the most a whole folder adds at once (500)
const MAX_INDEX_PASSES = 45;

/**
 * Bring the twin's index of what its files hold up to date, so a chat with it
 * is told what each copy is about and not only its file name. The server
 * describes a few files a pass and says how many wait, so this asks again
 * while a pass still got somewhere. Each pass takes its own turn after what is
 * on its way into the twin, so an add made meanwhile goes ahead of the next.
 *
 * It never fails: a twin works without descriptions, and the next time its
 * owner opens its pages the index is tried again.
 */
export async function indexTwinFiles(
	actions: InsightActions,
	twinId: string,
): Promise<void> {
	for (let pass = 0; pass < MAX_INDEX_PASSES; pass += 1) {
		const result = await queueForTwin(twinId, () =>
			callPixel(
				actions,
				pixel("WorkIndexTwinFiles", { project: twinId }),
				twinIndexSchema,
			),
		).catch(() => null);
		// nothing waits, or what waits cannot be described now: no text model, or a file the model fails on
		if (!result || result.remaining <= 0 || result.described <= 0) return;
	}
}

/** Make the twin's files folder. Only where it is known to be missing. */
export async function createTwinFolder(
	actions: InsightActions,
	twinId: string,
): Promise<void> {
	await callPixel(
		actions,
		twinFiles(twinId).createDirectory(TWIN_FILES_PATH),
		z.unknown(),
	);
}

// one folder per kind, so a later version can move them under per-audience sets
const SAVED_FOLDERS: Partial<Record<ConnectorSavedFile["service"], string>> = {
	"outlook-mail": "emails",
	"outlook-calendar": "meetings",
	"teams-chats": "teams-chats",
};

/**
 * Copy something in the page's files into the twin's, and record which item
 * it came from when a viewer saved it, so the owner's lists can mark it. It
 * has to run in the insight the file was saved into, which is where the copy
 * reads it from. Nothing is overwritten: a name already taken gets a numbered
 * copy. Copies into one twin run one after another.
 *
 * @returns The copy; it is in the twin even when its source could not be recorded.
 * @throws when the copy itself could not be made.
 */
export function copyToTwin(
	actions: InsightActions,
	twinId: string,
	source: TwinSource,
): Promise<TwinCopy> {
	const folder = (source.service && SAVED_FOLDERS[source.service]) || "files";
	return queueForTwin(twinId, async () => {
		const { targetFilePath: path, size } = await callPixel(
			actions,
			pixel("Copy", {
				sourceType: "INSIGHT",
				sourceFilePath: source.path,
				target: twinId,
				targetType: "PROJECT",
				targetFilePath: `${TWIN_FILES_PATH.slice(1)}/${folder}/${source.name}`,
			}),
			z.object({
				targetFilePath: z.string(),
				size: z.number().optional(),
			}),
		);
		if (!source.itemKey) return { path, size };
		try {
			// read again each time: another window may have added to it since
			const sources = await readTwinSources(
				actions,
				twinId,
				await listTwinTop(actions, twinId),
			);
			await callPixel(
				actions,
				twinFiles(twinId).save(
					TWIN_SOURCES_PATH,
					JSON.stringify({
						...sources,
						[path]: source.itemKey,
						// The drive a file is in, by the file's id: a check for a newer version cannot read a file
						// of a shared or Teams drive without it. An entry of its own, so every value stays text
						// and a window still on older code goes on reading the record, and keeps the entry.
						...(source.driveId && {
							[`${DRIVE_ENTRY}${source.itemKey}`]: source.driveId,
						}),
					}),
				),
				z.unknown(),
			);
			// Told to the server, which reads the item in the record: a check then compares the copy with
			// now, and not with the day a server next loads its file. The copy is in and recorded either way.
			await callPixel(
				actions,
				pixel("WorkNoteTwinCopy", { project: twinId, filePath: path }),
				z.unknown(),
			).catch(() => undefined);
			return { path, size };
		} catch (cause) {
			return { path, size, recordError: reason(cause) };
		}
	});
}

const transcriptPageSchema = z.object({
	subject: z.string().optional(),
	transcript: z.string().optional(),
	hasMore: z.boolean().optional(),
	nextOffset: z.number().optional(),
	message: z.string().optional(),
});
// a page is about three quarters of an hour of talk, so this is a meeting of a whole day
const MAX_TRANSCRIPT_PAGES = 12;

/** What was said in a meeting, or why that cannot be read. */
export type MeetingTranscript =
	| {
			/** The meeting's subject; empty when it has none. */
			subject: string;
			/** A line for each turn, starting with who spoke. */
			text: string;
			/** Whether the meeting ran on past what was read. */
			isCutShort: boolean;
	  }
	| {
			/** Why there is nothing to read, in the server's words. */
			message: string;
	  };

/**
 * Read what was said in the Teams meeting of an event on the owner's Outlook
 * calendar, a page at a time until it is all read. Only a server whose
 * Microsoft sign in asks for the transcript scope can.
 *
 * @param eventId - The event, as the calendar names it.
 * @param maxPages - How many pages to read at most. One is enough to say
 * whether the meeting has a transcript; a meeting that ran on past them
 * comes back cut short.
 */
// shortcut: not yet run against Microsoft when written, so check it against a real meeting
export async function readMeetingTranscript(
	actions: InsightActions,
	eventId: string,
	maxPages = MAX_TRANSCRIPT_PAGES,
): Promise<MeetingTranscript> {
	const pages: string[] = [];
	let subject = "";
	let offset: number | undefined;
	for (let page = 0; page < maxPages; page += 1) {
		const answer = await callPixel(
			actions,
			pixel("MicrosoftCalendarGetMeetingTranscript", {
				id: eventId,
				offset,
			}),
			transcriptPageSchema,
		);
		subject = answer.subject ?? subject;
		if (answer.transcript === undefined)
			// a meeting with a transcript answers no message, so one on a later page is not an answer for all of it
			return pages.length === 0
				? {
						message:
							answer.message ?? "This meeting has no transcript.",
					}
				: { subject, text: pages.join("\n"), isCutShort: true };
		pages.push(answer.transcript);
		if (!answer.hasMore || answer.nextOffset === undefined)
			return {
				subject,
				text: pages.join("\n"),
				// more was promised, without saying where it starts
				isCutShort: answer.hasMore === true,
			};
		offset = answer.nextOffset;
	}
	return { subject, text: pages.join("\n"), isCutShort: true };
}

/**
 * Which of the meetings in a stretch of the owner's Outlook calendar have a
 * transcript, for the calendar to mark without opening each. Only a server
 * whose Microsoft sign in asks for the transcript scope can say.
 *
 * @param start - Where the stretch starts.
 * @param end - Where it ends.
 * @returns The ids of those events, as the calendar names them.
 */
export async function listTranscribedMeetings(
	actions: InsightActions,
	start: Date,
	end: Date,
): Promise<string[]> {
	const answer = await callPixel(
		actions,
		pixel("MicrosoftCalendarListMeetingTranscripts", {
			start: start.toISOString(),
			end: end.toISOString(),
		}),
		z.object({ events: z.array(z.string()) }),
	);
	return answer.events;
}

/**
 * A meeting's transcript as the Markdown file a twin keeps beside the
 * meeting: its subject as the title, then a line for each turn.
 */
export function meetingTranscriptFile(
	transcript: Extract<MeetingTranscript, { text: string }>,
): File {
	const subject = transcript.subject.trim() || "Meeting";
	return new File(
		[
			`# ${subject}: transcript\n\n${transcript.text}\n`,
			transcript.isCutShort
				? "\nThe meeting went on past this point; the rest of its transcript was not read.\n"
				: "",
		],
		`${sanitizeFileNameStem(subject).slice(0, 100) || "Meeting"}-transcript.md`,
		{ type: "text/markdown" },
	);
}

/**
 * Copy what the owner chose into the twin, one after another. Every one is
 * tried, so one that fails does not keep the rest out.
 *
 * @param onCopied - Told as each is copied, so a caller knows which never to
 * copy again; the next copy waits for what this returns.
 * @throws when any could not be copied, naming each with the reason.
 */
export async function addTwinKnowledge(
	actions: InsightActions,
	twinId: string,
	sources: TwinSource[],
	onCopied?: (source: TwinSource) => void | Promise<void>,
): Promise<void> {
	const failures: string[] = [];
	for (const source of sources) {
		try {
			await copyToTwin(actions, twinId, source);
		} catch (cause) {
			failures.push(`"${source.name}": ${reason(cause)}`);
			continue;
		}
		await onCopied?.(source);
	}
	if (failures.length) throw new Error(failures.join(" "));
}
