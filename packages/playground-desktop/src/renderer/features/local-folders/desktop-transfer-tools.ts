import {
	type ClientTool,
	type ClientToolOutcome,
	normalizeFolderPath,
} from "@semoss/chat";
import { getI18n } from "@semoss/i18n";
import { getErrorMessage } from "@semoss/utility/error";
import type { RoomFilesBytesApi } from "../room-files/room-files-bytes.api";
import { DESKTOP_FOLDERS_NAME, type DesktopFolders } from "./desktop-folders";

/**
 * What the desktop's copy tools do, after `desktop_`: bring a file into Room
 * Files, or save one back to the user's folder.
 */
export const DESKTOP_TRANSFER_OPERATIONS = ["import", "export"] as const;

/** One of the copy tools' operations. */
type DesktopTransferOperation = (typeof DESKTOP_TRANSFER_OPERATIONS)[number];

/**
 * Where in Room Files an imported file lands unless the call names a place: a
 * dot folder, kept apart from the user's own files. The copy is the agent's
 * working file across turns, and links in the chat point at it, so it is kept
 * until the next import replaces it or the room goes.
 */
const DESKTOP_IMPORT_FOLDER = ".desktop";

/**
 * How the model is told to call another desktop tool. In an agent run the
 * server lists room tools under a prefix, such as `a__room___desktop_export`,
 * and tells the model to search for a tool it cannot see, which never finds
 * these; so the text names the end of the name and says not to search.
 *
 * @param operation - The tool's operation, such as `export`.
 * @returns The phrase to put in a description or a result.
 */
export const describeDesktopTool = (operation: string): string =>
	`the tool whose name ends in desktop_${operation} (always in your tools; never search for it)`;

/** What the copy tools need from the room and the host. */
interface DesktopTransferDeps {
	/** The room whose files the copies go to and come from. */
	roomId: string;
	/** The room's attached folders now. */
	getFolder: () => DesktopFolders;
	/** Tells the chat the Desktop tree changed. */
	onDesktopChanged: () => void;
	/** Reads and writes the room's files as bytes. */
	api: RoomFilesBytesApi;
	/** Which folders are attached, as the folder tools tell the model. */
	scope: string;
}

/**
 * A failed call, as the model reads it.
 *
 * @param error - What went wrong.
 * @returns The outcome.
 */
const failed = (error: string): ClientToolOutcome => ({
	isError: true,
	payload: { error },
});

/**
 * A path argument, normalized, or null when it is missing or names the root.
 *
 * @param value - The argument.
 * @returns The path, or null.
 * @throws When the path climbs out or is not a string.
 */
const readPath = (value: unknown): string | null =>
	normalizeFolderPath(value) || null;

/**
 * The fields every copy tool shares.
 *
 * @param operation - Which copy tool.
 * @returns Its name, title, setting, and summary.
 */
const describeTransfer = (operation: DesktopTransferOperation) => ({
	name: `desktop_${operation}`,
	title: getI18n().t(`desktop:localFolders.titles.${operation}`),
	// its own setting, as every desktop tool has, never a Room Files one
	modeKey: `desktop_folder_${operation}`,
	summarize: (args: Record<string, unknown>): string => {
		const from = typeof args.path === "string" ? args.path : "";
		const to = typeof args.to === "string" ? args.to : "";
		return to
			? getI18n().t("chatTools:tools.moveSummary", { from, to })
			: from;
	},
});

/**
 * `desktop_import`: copy one file from the attached folders into Room Files,
 * byte for byte, where the server's own tools read and change it as they do
 * any room file: ReadFile reads PDF, Word, PowerPoint and Excel as Markdown,
 * and the PowerPoint and Word tools edit them. Runs at once unless the user
 * says otherwise: a read sends a file's content to the server just the same.
 *
 * @param deps - The room, its folders, and the room files API.
 * @returns The tool.
 */
export const createDesktopImportTool = (
	deps: DesktopTransferDeps,
): ClientTool => ({
	...describeTransfer("import"),
	description: `Copy a file from ${DESKTOP_FOLDERS_NAME} on the user's computer into Room Files, so your file tools can work on it there. Reading it there handles PDF, Word, PowerPoint and Excel files, and the room's PowerPoint and Word tools can change it. The copy goes to ${DESKTOP_IMPORT_FOLDER}/<path>, a working folder kept apart from the user's own files, unless you set to, and replaces an earlier copy there. Import again to see the file as it is now; save a result back with ${describeDesktopTool("export")}. ${deps.scope}`,
	inputSchema: {
		type: "object",
		properties: {
			path: {
				type: "string",
				description:
					"The file on the user's computer, starting with its attached folder's name.",
			},
			to: {
				type: "string",
				description: `Where to put the copy in Room Files. Defaults to ${DESKTOP_IMPORT_FOLDER}/<path>.`,
			},
		},
		required: ["path"],
	},
	usualMode: "auto",
	approvalNote: "The user approves each copy before it runs.",
	run: async (args) => {
		try {
			const from = readPath(args.path);
			if (!from) {
				return failed("path is required and must name a file.");
			}
			const to = readPath(args.to) ?? `${DESKTOP_IMPORT_FOLDER}/${from}`;
			const folder = deps.getFolder();
			const entry = await folder.stat(from);
			if (!entry) {
				return failed(`Nothing exists at ${from}.`);
			}
			if (entry.kind !== "file") {
				return failed(
					`${from} is a folder. Import the files in it one at a time; ${describeDesktopTool("list")} shows them.`,
				);
			}
			const bytes = new Uint8Array(
				await (await folder.readFile(from)).arrayBuffer(),
			);
			await deps.api.write(deps.roomId, to, bytes);
			return {
				isError: false,
				payload: {
					from,
					path: to,
					size: bytes.length,
					note: `The copy is in Room Files at ${to}. Work on it there, and save a result to the user's computer with ${describeDesktopTool("export")}.`,
				},
			};
		} catch (error) {
			return failed(getErrorMessage(error, "") || "The copy failed.");
		}
	},
});

/**
 * `desktop_export`: save one file from Room Files to the attached folders,
 * byte for byte, so a deck, document or workbook the server's tools made or
 * changed reaches the user's disk intact. It replaces a file already there,
 * so it asks first unless the user says otherwise.
 *
 * @param deps - The room, its folders, and the room files API.
 * @returns The tool.
 */
export const createDesktopExportTool = (
	deps: DesktopTransferDeps,
): ClientTool => ({
	...describeTransfer("export"),
	description: `Save a file from Room Files to ${DESKTOP_FOLDERS_NAME} on the user's computer, byte for byte, such as a document, deck or workbook you made or changed. Replaces the file at to when there is one. Missing folders are created. ${deps.scope}`,
	inputSchema: {
		type: "object",
		properties: {
			path: {
				type: "string",
				description: "The file in Room Files.",
			},
			to: {
				type: "string",
				description:
					"Where to save it on the user's computer, starting with an attached folder's name.",
			},
		},
		required: ["path", "to"],
	},
	usualMode: "ask",
	approvalNote:
		"The user approves each save before it runs, since it changes their disk.",
	run: async (args) => {
		try {
			const from = readPath(args.path);
			if (!from) {
				return failed(
					"path is required and must name a file in Room Files.",
				);
			}
			const to = readPath(args.to);
			if (!to) {
				return failed(
					"to is required and must name a file inside an attached folder.",
				);
			}
			const folder = deps.getFolder();
			// a folder that does not exist yet is created by the write
			const existing = await folder.stat(to).catch(() => null);
			if (existing?.kind === "directory") {
				const name = from.split("/").pop() ?? from;
				return failed(
					`${to} is a folder. Name the file to save, such as ${to}/${name}.`,
				);
			}
			const bytes = await deps.api.read(deps.roomId, from);
			await folder.writeBytes(to, bytes);
			deps.onDesktopChanged();
			return {
				isError: false,
				payload: {
					from,
					path: to,
					size: bytes.length,
					replaced: existing !== null,
				},
			};
		} catch (error) {
			return failed(getErrorMessage(error, "") || "The save failed.");
		}
	},
});
