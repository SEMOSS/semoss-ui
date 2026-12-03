import { describe, expect, it, vi } from "vitest";
import { Blob as NodeBlob } from "node:buffer";
import type { FolderEntry, ToolFolder } from "@semoss/chat";
import type { ConvertDocument } from "../document-markdown/document-markdown-convert.api";
import { readDesktopFile } from "./desktop-read-file";

/** A folder over the given files, each path's contents as text or bytes. */
const folderOf = (
	files: Record<string, string | Uint8Array<ArrayBuffer>>,
): ToolFolder =>
	({
		toolPrefix: "desktop",
		stat: async (path: string): Promise<FolderEntry | null> => {
			if (path in files) {
				return { path, name: path, kind: "file" };
			}
			return Object.keys(files).some((file) =>
				file.startsWith(`${path}/`),
			)
				? { path, name: path, kind: "directory" }
				: null;
		},
		readFile: async (path: string) =>
			new NodeBlob([files[path] ?? ""]) as unknown as Blob,
	}) as unknown as ToolFolder;

/** A converter that returns the given Markdown. */
const convertTo = (text: string) => vi.fn<ConvertDocument>(async () => text);

/** A converter that must not be called. */
const noConvert = () =>
	vi.fn<ConvertDocument>(async () => {
		throw new Error("not a document");
	});

describe("readDesktopFile", () => {
	it("returns numbered lines, as ReadFile does", async () => {
		const folder = folderOf({ "notes/a.md": "one\r\ntwo\nthree\n" });

		const outcome = await readDesktopFile(
			folder,
			{ path: "notes/a.md" },
			noConvert(),
		);

		expect(outcome).toEqual({
			isError: false,
			payload: { content: "     1\tone\n     2\ttwo\n     3\tthree\n" },
		});
	});

	it("pages with offset and limit and marks where to continue", async () => {
		const folder = folderOf({ "notes/a.md": "one\ntwo\nthree\nfour" });

		const outcome = await readDesktopFile(
			folder,
			{ path: "notes/a.md", offset: "2", limit: 2 },
			noConvert(),
		);

		expect(outcome.payload.content).toBe(
			"     2\ttwo\n     3\tthree\n\n[--- file continues: showing lines 2-3 of 4; continue with offset=4. ---]\n",
		);
	});

	it("returns nothing past the end, and treats bad offsets and limits as ReadFile does", async () => {
		const folder = folderOf({ "notes/a.md": "one\ntwo\n" });

		const past = await readDesktopFile(
			folder,
			{ path: "notes/a.md", offset: 3 },
			noConvert(),
		);
		const clamped = await readDesktopFile(
			folder,
			{ path: "notes/a.md", offset: 0, limit: -5 },
			noConvert(),
		);

		expect(past).toEqual({ isError: false, payload: { content: "" } });
		expect(clamped.payload.content).toBe("     1\tone\n     2\ttwo\n");
	});

	it("converts a document to Markdown on every read", async () => {
		const folder = folderOf({ "notes/plan.docx": "PK" });
		const convert = convertTo("# Plan\n\nBody");

		const first = await readDesktopFile(
			folder,
			{ path: "notes/plan.docx" },
			convert,
		);
		await readDesktopFile(folder, { path: "notes/plan.docx" }, convert);

		expect(first.payload.content).toBe(
			"     1\t# Plan\n     2\t\n     3\tBody\n",
		);
		expect(convert).toHaveBeenCalledWith(
			new TextEncoder().encode("PK"),
			"docx",
		);
		expect(convert).toHaveBeenCalledTimes(2);
	});

	it("reports a failed conversion by its last line", async () => {
		const folder = folderOf({ "notes/deck.pptx": "PK" });
		const convert = vi.fn<ConvertDocument>(async () => {
			throw new Error(
				"Traceback\n  ...\nDocumentInputError: needs Docling",
			);
		});

		const outcome = await readDesktopFile(
			folder,
			{ path: "notes/deck.pptx" },
			convert,
		);

		expect(outcome).toEqual({
			isError: true,
			payload: {
				error: "Error: could not extract text from notes/deck.pptx: DocumentInputError: needs Docling",
			},
		});
	});

	it("words its errors as ReadFile does", async () => {
		const folder = folderOf({
			"notes/a.md": "a",
			"notes/logo.png": new Uint8Array([0x89, 0, 1]),
		});
		const read = (args: Record<string, unknown>) =>
			readDesktopFile(folder, args, noConvert());

		expect((await read({})).payload.error).toBe("Error: path is required");
		expect((await read({ path: "notes/none.md" })).payload.error).toBe(
			"Error: file not found: notes/none.md",
		);
		expect((await read({ path: "notes" })).payload.error).toBe(
			"Error: not a file: notes",
		);
		expect((await read({ path: "notes/logo.png" })).payload.error).toBe(
			"Error: notes/logo.png is a binary file (3 bytes); desktop_read only returns text. Supported documents: pdf, docx, pptx, xlsx.",
		);
		expect((await read({ path: "../secret.md" })).payload.error).toBe(
			"Error: ../secret.md is outside the attached folders",
		);
	});
});
