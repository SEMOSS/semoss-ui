import { describe, expect, it, vi } from "vitest";
import { Blob as NodeBlob } from "node:buffer";
import { createMemoryFileSource } from "../../test/memory-file-source";
import type { RoomFilesBytesApi } from "../room-files/room-files-bytes.api";
import { DesktopFolders } from "./desktop-folders";
import {
	createDesktopExportTool,
	createDesktopImportTool,
} from "./desktop-transfer-tools";

// jsdom's Blob has no arrayBuffer; browsers and Electron do
vi.stubGlobal("Blob", NodeBlob);

vi.mock("@semoss/i18n", async (importOriginal) => ({
	...(await importOriginal<typeof import("@semoss/i18n")>()),
	getI18n: () => ({ t: (key: string) => key }),
}));

/**
 * One attached folder, notes, with a document and a subfolder, and a room
 * whose files are kept in memory.
 */
const setup = () => {
	const notes = createMemoryFileSource({
		"/plan.docx": "PK\u0003\u0004word",
		"/drafts/old.md": "# Old",
	});
	const folder = new DesktopFolders([{ name: "notes", source: notes }]);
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
	const onDesktopChanged = vi.fn();
	const deps = {
		roomId: "room-1",
		getFolder: () => folder,
		onDesktopChanged,
		api,
		scope: 'Each attached folder is a top level entry: "notes".',
	};
	return {
		notes,
		roomFiles,
		api,
		onDesktopChanged,
		importTool: createDesktopImportTool(deps),
		exportTool: createDesktopExportTool(deps),
	};
};

describe("desktop_import", () => {
	it("copies a file's bytes into the hidden .desktop/ working folder by default", async () => {
		const { importTool, roomFiles } = setup();

		const outcome = await importTool.run({ path: "notes/plan.docx" });

		expect(outcome).toMatchObject({
			isError: false,
			payload: {
				from: "notes/plan.docx",
				path: ".desktop/notes/plan.docx",
				size: 8,
			},
		});
		expect(roomFiles.get(".desktop/notes/plan.docx")).toEqual(
			new TextEncoder().encode("PK\u0003\u0004word"),
		);
	});

	it("names the other desktop tools by how their name ends, which a prefixed agent tool still matches", async () => {
		const { importTool, exportTool } = setup();

		const outcome = await importTool.run({ path: "notes/plan.docx" });

		expect(String(outcome.payload.note)).toContain(
			"the tool whose name ends in desktop_export (always in your tools; never search for it)",
		);
		expect(importTool.description).toContain("ends in desktop_export");
		expect(importTool.description).not.toMatch(/with desktop_export\b/);
		expect(exportTool.description).toContain('"notes"');
	});

	it("puts the copy where the call says", async () => {
		const { importTool, roomFiles } = setup();

		await importTool.run({
			path: "notes/plan.docx",
			to: "inputs/plan.docx",
		});

		expect([...roomFiles.keys()]).toEqual(["inputs/plan.docx"]);
	});

	it("refuses a folder, a missing file, and a path outside the folders", async () => {
		const { importTool, api } = setup();

		const folder = await importTool.run({ path: "notes/drafts" });
		const missing = await importTool.run({ path: "notes/nope.pptx" });
		const unknown = await importTool.run({ path: "other/plan.docx" });
		const climbing = await importTool.run({ path: "notes/../secret" });
		const empty = await importTool.run({});

		expect(folder.payload.error).toContain("is a folder");
		expect(missing.payload.error).toBe(
			"Nothing exists at notes/nope.pptx.",
		);
		expect(unknown.payload.error).toContain("is not an attached folder");
		expect(climbing.isError).toBe(true);
		expect(empty.payload.error).toContain("path is required");
		expect(api.write).not.toHaveBeenCalled();
	});

	it("reports the server's failure", async () => {
		const { importTool, api } = setup();
		vi.mocked(api.write).mockRejectedValueOnce(
			new Error("Room is not active"),
		);

		const outcome = await importTool.run({ path: "notes/plan.docx" });

		expect(outcome).toEqual({
			isError: true,
			payload: { error: "Room is not active" },
		});
	});

	it("runs at once and summarizes where it copies", () => {
		const { importTool } = setup();

		expect(importTool.usualMode).toBe("auto");
		expect(importTool.summarize?.({ path: "notes/plan.docx" })).toBe(
			"notes/plan.docx",
		);
	});
});

describe("desktop_export", () => {
	it("writes a Room Files file's bytes to a new file, making its folders", async () => {
		const { exportTool, roomFiles, notes, onDesktopChanged } = setup();
		roomFiles.set("deck.pptx", new Uint8Array([80, 75, 3, 4]));

		const outcome = await exportTool.run({
			path: "deck.pptx",
			to: "notes/out/deck.pptx",
		});

		expect(outcome).toEqual({
			isError: false,
			payload: {
				from: "deck.pptx",
				path: "notes/out/deck.pptx",
				size: 4,
				replaced: false,
			},
		});
		expect(notes.files.get("/out/deck.pptx")).toBe("PK\u0003\u0004");
		expect(onDesktopChanged).toHaveBeenCalledTimes(1);
	});

	it("replaces a file that is there, and says so", async () => {
		const { exportTool, roomFiles, notes } = setup();
		roomFiles.set(
			".desktop/notes/plan.docx",
			new TextEncoder().encode("new"),
		);

		const outcome = await exportTool.run({
			path: ".desktop/notes/plan.docx",
			to: "notes/plan.docx",
		});

		expect(outcome.payload.replaced).toBe(true);
		expect(notes.files.get("/plan.docx")).toBe("new");
	});

	it("refuses the folder itself, a folder, and a missing destination", async () => {
		const { exportTool, roomFiles, onDesktopChanged } = setup();
		roomFiles.set("deck.pptx", new Uint8Array([1]));

		const root = await exportTool.run({ path: "deck.pptx", to: "notes" });
		const folder = await exportTool.run({
			path: "deck.pptx",
			to: "notes/drafts",
		});
		const none = await exportTool.run({ path: "deck.pptx" });

		expect(root.payload.error).toContain("is a folder");
		expect(folder.payload.error).toBe(
			"notes/drafts is a folder. Name the file to save, such as notes/drafts/deck.pptx.",
		);
		expect(none.payload.error).toContain("to is required");
		expect(onDesktopChanged).not.toHaveBeenCalled();
	});

	it("leaves the disk alone when Room Files has no such file", async () => {
		const { exportTool, notes, onDesktopChanged } = setup();

		const outcome = await exportTool.run({
			path: "missing.pptx",
			to: "notes/missing.pptx",
		});

		expect(outcome).toEqual({
			isError: true,
			payload: { error: "The filePath /missing.pptx does not exist" },
		});
		expect(notes.files.has("/missing.pptx")).toBe(false);
		expect(onDesktopChanged).not.toHaveBeenCalled();
	});

	it("asks first, since it changes the disk", () => {
		const { exportTool } = setup();

		expect(exportTool.usualMode).toBe("ask");
		expect(exportTool.approvalNote).toBeTruthy();
	});
});
