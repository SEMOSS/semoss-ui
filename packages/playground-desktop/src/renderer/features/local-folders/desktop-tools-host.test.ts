import { describe, expect, it, vi } from "vitest";
import { Blob as NodeBlob } from "node:buffer";
import { createMemoryFileSource } from "../../test/memory-file-source";
import type { RoomFilesBytesApi } from "../room-files/room-files-bytes.api";
import { createDesktopToolsHost } from "./desktop-tools-host";
import type { LocalFolder, LocalFoldersHost } from "./local-folders-host";

// jsdom's Blob has no arrayBuffer; browsers and Electron do
vi.stubGlobal("Blob", NodeBlob);

vi.mock("@semoss/i18n", async (importOriginal) => ({
	...(await importOriginal<typeof import("@semoss/i18n")>()),
	getI18n: () => ({ t: (key: string) => key }),
}));

const NOTES: LocalFolder = { id: "f1", name: "notes" };

/**
 * A machine with one folder, notes, holding `q3.md` and `deck.pptx`, that the
 * room can attach, and a room whose files are kept in memory.
 */
const setup = () => {
	const notes = createMemoryFileSource({
		"/q3.md": "# Q3",
		"/deck.pptx": "PK",
	});
	const roomFiles = new Map<string, Uint8Array>();
	const api: RoomFilesBytesApi = {
		read: vi.fn(async (_roomId, path) => {
			const bytes = roomFiles.get(path);
			if (!bytes) {
				throw new Error(`The filePath /${path} does not exist`);
			}
			return bytes;
		}),
		write: vi.fn(async (_roomId, path, bytes) => {
			roomFiles.set(path, bytes);
		}),
	};
	const folders: LocalFoldersHost = {
		fileManagerName: "Finder",
		list: vi.fn(async () => [NOTES]),
		pick: vi.fn(async () => [NOTES]),
		detach: vi.fn(async () => []),
		source: vi.fn(() => notes),
		open: vi.fn(async () => undefined),
		reveal: vi.fn(async () => undefined),
		watch: vi.fn(() => () => undefined),
	};
	return {
		host: createDesktopToolsHost(folders, api),
		folders,
		notes,
		roomFiles,
		api,
	};
};

describe("the desktop's tools host", () => {
	it("owns the desktop tools by name, the retired ones too, whatever is attached", () => {
		const { host } = setup();
		expect(host.owns("desktop_import")).toBe(true);
		expect(host.owns("desktop_export")).toBe(true);
		// past calls to tools the desktop no longer offers still render as its own
		expect(host.owns("desktop_read")).toBe(true);
		expect(host.owns("desktop_write")).toBe(true);
		expect(host.owns("desktop_nope")).toBe(false);
		expect(host.owns("folder_read")).toBe(false);
	});

	it("offers a room's folder tools once it has folders, and tells the room", async () => {
		const { host } = setup();
		const onChange = vi.fn();
		host.subscribe("room-1", onChange);
		expect(host.list("room-1")).toEqual([]);

		await host.load?.("room-1");

		expect(onChange).toHaveBeenCalledWith(undefined);
		const tools = host.list("room-1");
		// finding files runs here; reading and changing them is the server's
		expect(tools.map((tool) => tool.name)).toEqual([
			"desktop_list",
			"desktop_search",
			"desktop_import",
			"desktop_export",
		]);
		expect(
			tools.find((tool) => tool.name === "desktop_export"),
		).toMatchObject({
			title: "desktop:localFolders.titles.export",
			usualMode: "ask",
			// its own setting: a Room Files choice never applies to this machine's disk
			modeKey: "desktop_folder_export",
		});
		expect(
			tools.find((tool) => tool.name === "desktop_import"),
		).toMatchObject({
			usualMode: "auto",
			modeKey: "desktop_folder_import",
		});
		for (const tool of tools) {
			expect(tool.modeKey).toMatch(/^desktop_folder_/);
		}
		// the tools that name paths are told which folders are attached
		for (const name of [
			"desktop_list",
			"desktop_import",
			"desktop_export",
		]) {
			expect(
				tools.find((tool) => tool.name === name)?.description,
			).toContain('"notes"');
		}
		const list = tools.find((tool) => tool.name === "desktop_list");
		expect(list?.description).toContain("ends in desktop_import");
		// the same tools while the folders are the same
		expect(host.list("room-1")).toBe(tools);
	});

	it("points a listing of a file to import, not to a read it no longer has", async () => {
		const { host } = setup();
		host.subscribe("room-1", vi.fn());
		await host.load?.("room-1");
		const list = host
			.list("room-1")
			.find((tool) => tool.name === "desktop_list");

		const file = await list?.run({ path: "notes/deck.pptx" });
		const folder = await list?.run({ path: "notes" });

		expect(file).toEqual({
			isError: true,
			payload: {
				error: "notes/deck.pptx is a file. Copy it into Room Files with the tool whose name ends in desktop_import (always in your tools; never search for it) to read it.",
			},
		});
		expect(folder?.isError).toBe(false);
	});

	it("copies a deck into Room Files and back to the folder, and tells its Files", async () => {
		const { host, notes, roomFiles, api } = setup();
		const onChange = vi.fn();
		host.subscribe("room-1", onChange);
		await host.load?.("room-1");
		const tools = host.list("room-1");
		const importTool = tools.find((tool) => tool.name === "desktop_import");
		const exportTool = tools.find((tool) => tool.name === "desktop_export");

		const imported = await importTool?.run({ path: "notes/deck.pptx" });
		// the server's tools change the copy
		roomFiles.set(
			".desktop/notes/deck.pptx",
			new Uint8Array([80, 75, 3, 4]),
		);
		const exported = await exportTool?.run({
			path: ".desktop/notes/deck.pptx",
			to: "notes/deck.pptx",
		});

		expect(imported?.payload).toMatchObject({
			path: ".desktop/notes/deck.pptx",
			size: 2,
		});
		expect(api.write).toHaveBeenCalledWith(
			"room-1",
			".desktop/notes/deck.pptx",
			new TextEncoder().encode("PK"),
		);
		expect(exported).toMatchObject({
			isError: false,
			payload: { path: "notes/deck.pptx", replaced: true },
		});
		expect(notes.files.get("/deck.pptx")).toBe("PK\u0003\u0004");
		// the Desktop tree holds every folder, so it is the one that re-reads
		expect(onChange).toHaveBeenCalledWith({ mountId: "desktop" });
	});

	it("keeps the room's folders for Files, and detaches them when a new chat is left", async () => {
		const { host, folders } = setup();
		host.subscribe("room-1", vi.fn());
		await host.load?.("room-1");

		expect(host.foldersFor("room-1").folders).toEqual([
			expect.objectContaining({ id: "f1", name: "notes" }),
		]);

		await host.discard?.("room-1");
		expect(folders.detach).toHaveBeenCalledWith("room-1", "f1");
	});

	it("lets go of a room once the chat stops listening", async () => {
		const { host } = setup();
		const stop = host.subscribe("room-1", vi.fn());
		await host.load?.("room-1");
		expect(host.list("room-1")).not.toEqual([]);

		stop();

		expect(host.list("room-1")).toEqual([]);
	});
});
