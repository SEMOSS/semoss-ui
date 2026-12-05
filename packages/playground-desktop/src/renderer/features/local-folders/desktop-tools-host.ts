import {
	type ClientTool,
	describeFolderTool,
	executeFolderTool,
	FOLDER_TOOL_OPERATIONS,
	type FolderToolOperation,
	type HostFiles,
	normalizeFolderPath,
	summarizeFolderToolCall,
	type ToolsHost,
	type ToolsHostChange,
} from "@semoss/chat";
import { getI18n } from "@semoss/i18n";
import {
	type RoomFilesBytesApi,
	roomFilesBytesApi,
} from "../room-files/room-files-bytes.api";
import { DESKTOP_MOUNT_ID } from "./desktop-files-source";
import { DESKTOP_FOLDERS_NAME } from "./desktop-folders";
import { createDesktopHostFiles } from "./desktop-host-files";
import {
	createDesktopExportTool,
	createDesktopImportTool,
	DESKTOP_TRANSFER_OPERATIONS,
	describeDesktopTool,
} from "./desktop-transfer-tools";
import type { LocalFolder, LocalFoldersHost } from "./local-folders-host";
import { RoomLocalFoldersStore } from "./room-local-folders.store";

/** What the desktop's tools are called before their operation. */
const DESKTOP_TOOL_PREFIX = "desktop";

/** What the model reads back for a desktop call where the folders are not. */
const DESKTOP_TOOLS_UNAVAILABLE =
	"Desktop folders are only available in the desktop app where they were attached. Tell the user to open this chat there, or attach the folders again.";

/** The desktop's tools host, with the folders it keeps for each room. */
export interface DesktopToolsHost extends ToolsHost {
	/**
	 * A room's attached folders, for the desktop's own Attach Folder.
	 *
	 * @param roomId - The room.
	 */
	foldersFor(roomId: string): RoomLocalFoldersStore;
}

/** What the host keeps for one room the chat has open. */
interface RoomEntry {
	readonly store: RoomLocalFoldersStore;
	readonly listeners: Set<(change?: ToolsHostChange) => void>;
	/** The room's tools and files, built for the folders they were built from. */
	cache: {
		folders: readonly LocalFolder[];
		tools: readonly ClientTool[];
		files: HostFiles;
	} | null;
}

/**
 * The folder tools the desktop still runs on this machine: finding files.
 * Reading and changing them happens on the server, in Room Files, after
 * `desktop_import`, so a document works exactly as it does on the web.
 */
const LOCAL_OPERATIONS: readonly FolderToolOperation[] = ["list", "search"];

/**
 * Whether a tool name is one of the desktop's tools. It also owns the folder
 * tools the desktop no longer offers, such as `desktop_read`, so past calls to
 * them still render as the desktop's.
 *
 * @param name - The name the model called.
 * @returns True for `desktop_list`, `desktop_import`, and the rest.
 */
const isDesktopToolName = (name: string): boolean => {
	if (!name.startsWith(`${DESKTOP_TOOL_PREFIX}_`)) {
		return false;
	}
	const operation = name.slice(DESKTOP_TOOL_PREFIX.length + 1);
	return (
		(FOLDER_TOOL_OPERATIONS as readonly string[]).includes(operation) ||
		(DESKTOP_TRANSFER_OPERATIONS as readonly string[]).includes(operation)
	);
};

/**
 * `desktop_list`'s answer for a path that is a file, which the shared listing
 * would send to a `desktop_read` that is no longer offered.
 *
 * @param entry - The room's folders.
 * @param args - The call's arguments.
 * @returns The error to return, or null to list as usual.
 */
const listFileError = async (
	entry: RoomEntry,
	args: Record<string, unknown>,
): Promise<string | null> => {
	try {
		const path = normalizeFolderPath(args.path);
		const found = path ? await entry.store.toolFolder.stat(path) : null;
		return found?.kind === "file"
			? `${path} is a file. Copy it into Room Files with ${describeDesktopTool("import")} to read it.`
			: null;
	} catch {
		// the listing reports a bad path in its own words
		return null;
	}
};

/**
 * The tools over a room's attached folders, each folder a top level entry
 * named after it: list and search run on this machine, and import and export
 * copy files to and from Room Files, where the server's tools do the rest.
 *
 * @param roomId - The room.
 * @param entry - The room's folders.
 * @param notify - Tells the chat a folder's files changed.
 * @param api - Reads and writes the room's files as bytes.
 * @returns The tools, or none when nothing is attached.
 */
const buildTools = (
	roomId: string,
	entry: RoomEntry,
	notify: (change: ToolsHostChange) => void,
	api: RoomFilesBytesApi,
): ClientTool[] => {
	const folders = entry.store.folders;
	if (folders.length === 0) {
		return [];
	}
	const names = folders.map((folder) => JSON.stringify(folder.name));
	const space = {
		prefix: DESKTOP_TOOL_PREFIX,
		description: `${DESKTOP_FOLDERS_NAME} (folders on the user's own computer that they attached to this chat)`,
		scope: `Each attached folder is a top level entry named after it: ${names.join(", ")}. Start every path with one of them, such as ${JSON.stringify(`${folders[0]?.name}/notes.md`)}. Here you can only list and search them: to read, change or convert one, including PDF, Word, PowerPoint and Excel files, copy it into Room Files with ${describeDesktopTool("import")} and work on it there, then save the result back with ${describeDesktopTool("export")}.`,
	};
	/** Tells the chat the Desktop tree, which holds every folder, changed. */
	const notifyDesktop = () => notify({ mountId: DESKTOP_MOUNT_ID });
	const local = LOCAL_OPERATIONS.map((operation): ClientTool => {
		const tool = describeFolderTool(space, operation);
		return {
			...tool,
			title: getI18n().t(`desktop:localFolders.titles.${operation}`),
			// Its own setting, never the Room Files tool's: the room's settings
			// live on the server, and a choice made for the server's files must
			// not let an agent reach this machine's disk without asking.
			modeKey: `${DESKTOP_TOOL_PREFIX}_folder_${operation}`,
			summarize: (args) => summarizeFolderToolCall(tool.name, args),
			run: async (args) => {
				const fileError =
					operation === "list"
						? await listFileError(entry, args)
						: null;
				if (fileError) {
					return { isError: true, payload: { error: fileError } };
				}
				const outcome = await executeFolderTool(
					entry.store.toolFolder,
					tool.name,
					args,
				);
				return { isError: outcome.isError, payload: outcome.payload };
			},
		};
	});
	const transferDeps = {
		roomId,
		getFolder: () => entry.store.toolFolder,
		onDesktopChanged: notifyDesktop,
		api,
		scope: space.scope,
	};
	return [
		...local,
		createDesktopImportTool(transferDeps),
		createDesktopExportTool(transferDeps),
	];
};

/**
 * The tools the desktop runs for the chat: finding files in the folders
 * attached to each room from this machine and copying them to and from Room
 * Files, and those folders in the room's Files. It keeps a room's folders
 * while the chat has the room open.
 *
 * @param foldersHost - The way to the machine's folders, through the main process.
 * @param roomFilesApi - Reads and writes the room's files as bytes; defaults
 * to the SEMOSS server's room asset reactors.
 * @returns The host. Make one per window, so its rooms' folders keep their identity.
 */
export const createDesktopToolsHost = (
	foldersHost: LocalFoldersHost,
	roomFilesApi: RoomFilesBytesApi = roomFilesBytesApi,
): DesktopToolsHost => {
	const rooms = new Map<string, RoomEntry>();

	/** Tell everyone listening to a room. */
	const notify = (entry: RoomEntry, change?: ToolsHostChange): void => {
		for (const listener of entry.listeners) {
			listener(change);
		}
	};

	/** The room's entry, made on first use. */
	const entryFor = (roomId: string): RoomEntry => {
		const existing = rooms.get(roomId);
		if (existing) {
			return existing;
		}
		const entry: RoomEntry = {
			listeners: new Set(),
			cache: null,
			store: new RoomLocalFoldersStore({
				host: foldersHost,
				getRoomId: () => roomId,
				onFoldersChanged: () => notify(entry),
				// a folder's change is a change in the Desktop tree, under the
				// folder's name
				onFilesChanged: (folderId, paths) =>
					notify(entry, {
						mountId: DESKTOP_MOUNT_ID,
						paths: paths?.flatMap(
							(path) =>
								entry.store.filesSource.toDesktopPath(
									folderId,
									path,
								) ?? [],
						),
					}),
			}),
		};
		rooms.set(roomId, entry);
		return entry;
	};

	/** The room's tools and files, the same while its folders are. */
	const cacheFor = (roomId: string): NonNullable<RoomEntry["cache"]> => {
		const entry = entryFor(roomId);
		const folders = entry.store.folders;
		if (entry.cache?.folders !== folders) {
			entry.cache = {
				folders,
				tools: buildTools(
					roomId,
					entry,
					(change) => notify(entry, change),
					roomFilesApi,
				),
				files: createDesktopHostFiles(entry.store),
			};
		}
		return entry.cache;
	};

	return {
		owns: isDesktopToolName,
		list: (roomId) => (rooms.has(roomId) ? cacheFor(roomId).tools : []),
		files: (roomId) => cacheFor(roomId).files,
		subscribe: (roomId, onChange) => {
			const entry = entryFor(roomId);
			entry.listeners.add(onChange);
			return () => {
				entry.listeners.delete(onChange);
				// the chat let go of the room; its folders stay attached
				if (entry.listeners.size === 0) {
					entry.store.dispose();
					rooms.delete(roomId);
				}
			};
		},
		load: (roomId) => entryFor(roomId).store.load(),
		discard: async (roomId) => {
			const store = entryFor(roomId).store;
			// nothing is kept for a room that is gone
			await Promise.all(
				store.folders.map((folder) =>
					store.detach(folder.id).catch(console.error),
				),
			);
		},
		unavailableMessage: DESKTOP_TOOLS_UNAVAILABLE,
		foldersFor: (roomId) => entryFor(roomId).store,
	};
};
