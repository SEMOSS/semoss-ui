import { Session } from "@semoss/sdk/react";
import {
	decodeBase64ToBytes,
	encodeBytesToBase64,
} from "@semoss/utility/encoding";

/**
 * Top level entries of Room Files the chat hides and never touches, as
 * `RoomFolder` does: the room's tool settings live in `mcp`, and rewriting
 * them would switch the chat's tools and connectors off.
 */
const RESERVED_NAMES: readonly string[] = ["mcp", ".git", ".admin"];

/** Characters a quoted path in a pixel cannot carry. */
const UNSAFE_PATH = /["\\]/;

/** A room id that is safe to put in a pixel. */
const SAFE_ROOM_ID = /^[\w-]+$/;

/**
 * Reads and writes a room's files as bytes. Injected so the tools can be
 * tested without a server.
 */
export interface RoomFilesBytesApi {
	/**
	 * Read a file in Room Files.
	 *
	 * @param roomId - The room.
	 * @param path - The file, relative to Room Files' root.
	 */
	read(roomId: string, path: string): Promise<Uint8Array>;
	/**
	 * Create or replace a file in Room Files, making its folders.
	 *
	 * @param roomId - The room.
	 * @param path - The file, relative to Room Files' root.
	 * @param bytes - Its contents.
	 */
	write(roomId: string, path: string, bytes: Uint8Array): Promise<void>;
}

/**
 * The room id and file path as the room asset reactors take them, refusing
 * what a pixel cannot carry or what Room Files keeps for itself.
 *
 * @param roomId - The room.
 * @param path - A path relative to Room Files' root, without `..`.
 * @returns The quoted room id and the rooted file path.
 * @throws Error naming what is wrong with the path.
 */
const toPixelArgs = (
	roomId: string,
	path: string,
): { room: string; filePath: string } => {
	if (!SAFE_ROOM_ID.test(roomId)) {
		throw new Error("The room's id cannot be sent to the server.");
	}
	const inside = path.replace(/^\/+/, "");
	if (!inside) {
		throw new Error(
			"Name a file inside Room Files, not Room Files itself.",
		);
	}
	if (UNSAFE_PATH.test(inside)) {
		throw new Error(
			"Paths in Room Files cannot contain double quotes or backslashes.",
		);
	}
	const [top = ""] = inside.split("/");
	if (
		RESERVED_NAMES.some((name) => name.toLowerCase() === top.toLowerCase())
	) {
		throw new Error(
			`${top} in Room Files is kept for the room's own settings.`,
		);
	}
	return {
		room: JSON.stringify(roomId),
		filePath: JSON.stringify(`/${inside}`),
	};
};

/**
 * Run a pixel in the session's insight, throwing on any pixel error. The room
 * asset reactors name their room, so they need no room insight.
 *
 * @param pixel - The pixel.
 * @returns The first statement's output.
 */
const runInSessionInsight = async (pixel: string): Promise<unknown> => {
	const { errors, pixelReturn } = await Session.insight.run<[unknown]>(pixel);
	if (errors.length > 0) {
		throw new Error(errors.join("\n"));
	}
	return pixelReturn[0]?.output;
};

/**
 * A room's files as bytes, through the server's room asset reactors
 * (`GetRoomAssetsBase64`, `SaveRoomAssetsBase64`). They write straight to the
 * room's folder, which is where the server's agent tools read and write, so a
 * file copied here is the file ReadFile, the PowerPoint tools and the Word
 * skill work on.
 */
export const roomFilesBytesApi: RoomFilesBytesApi = {
	read: async (roomId, path) => {
		const { room, filePath } = toPixelArgs(roomId, path);
		const output = await runInSessionInsight(
			`META | GetRoomAssetsBase64(roomId=[${room}], filePath=[${filePath}]);`,
		);
		if (typeof output !== "string") {
			throw new Error(`The server did not return ${path}.`);
		}
		// an empty file comes back as an empty string
		return output === "" ? new Uint8Array() : decodeBase64ToBytes(output);
	},
	write: async (roomId, path, bytes) => {
		const { room, filePath } = toPixelArgs(roomId, path);
		// base64 carries any bytes, and never a closing encode marker
		await runInSessionInsight(
			`META | SaveRoomAssetsBase64(roomId=[${room}], filePath=[${filePath}], content=["<encode>${encodeBytesToBase64(bytes)}</encode>"], override=[true]);`,
		);
	},
};
