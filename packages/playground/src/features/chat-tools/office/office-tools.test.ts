import { loadDocx, saveDocx } from "ooxml-core/docx";
import { loadPresentation, manageComments } from "ooxml-core/pptx/automation";
import { beforeEach, describe, expect, it, vi } from "vitest";
import { Blob as NodeBlob } from "node:buffer";
import { webcrypto } from "node:crypto";
import { readFile } from "node:fs/promises";
import type { WorkFolderProvider } from "../folders/work-folder.types";
import { executeFolderTool } from "../tools/folder-tools";

const sourceDocx = () =>
	saveDocx({
		blocks: [
			{
				type: "paragraph",
				id: "p1",
				runs: [
					{ text: "Please review ", bold: true },
					{ text: "these numbers carefully." },
				],
			},
		],
		page: {
			width: 816,
			height: 1056,
			marginTop: 96,
			marginRight: 96,
			marginBottom: 96,
			marginLeft: 96,
		},
		warnings: [],
	});

const createFolder = (path: string, bytes: Uint8Array) => {
	const files = new Map([[path, bytes]]);
	const provider: WorkFolderProvider = {
		list: async () => [],
		stat: async (path) =>
			files.has(path) ? { path, name: path, kind: "file" } : null,
		readFile: vi.fn(
			async (path) =>
				new NodeBlob([
					new Uint8Array(files.get(path) ?? []).buffer,
				]) as unknown as Blob,
		),
		createBinary: vi.fn(async (path, bytes) => {
			if (files.has(path)) throw new Error("Already exists");
			files.set(path, bytes);
			return path;
		}),
		writeText: vi.fn(),
		createDirectory: vi.fn(),
		move: vi.fn(),
		remove: vi.fn(),
	};
	return { files, provider };
};

const run = (
	provider: WorkFolderProvider,
	name: "office_inspect" | "office_add_comments",
	args: Record<string, unknown>,
) => executeFolderTool(provider, name, args, "Room Files");

beforeEach(() => vi.stubGlobal("crypto", webcrypto));

describe("Office review tools with the real OOXML runtime", () => {
	it("anchors an exact quote across formatted Word runs, preserves source and existing comments", async () => {
		const original = await sourceDocx();
		const { provider, files } = createFolder("report.docx", original);
		const inspect = await run(provider, "office_inspect", {
			path: "report.docx",
		});
		expect(inspect.isError).toBe(false);
		expect(inspect.payload.entries).toMatchObject([
			{
				paragraphNumber: 1,
				text: "Please review these numbers carefully.",
			},
		]);
		const comments = [
			{
				paragraphNumber: 1,
				quote: "review these numbers",
				text: "Please cite the source.",
			},
		];
		const result = await run(provider, "office_add_comments", {
			path: "report.docx",
			sourceHash: inspect.payload.sourceHash,
			outputPath: "reviewed.docx",
			comments,
		});
		expect(result.isError).toBe(false);
		expect(result.changes).toMatchObject([
			{ path: "reviewed.docx", kind: "created" },
		]);
		expect(files.get("report.docx")).toEqual(original);
		const { model } = await loadDocx(
			files.get("reviewed.docx") as Uint8Array,
		);
		expect(model.comments).toMatchObject([
			{ text: comments[0].text, author: "SEMOSS AI" },
		]);
		const paragraph = model.blocks[0];
		if (paragraph.type !== "paragraph")
			throw new Error("Expected paragraph");
		expect(
			paragraph.runs
				.filter((run) => run.commentIds?.length)
				.map((run) => run.text)
				.join(""),
		).toBe(comments[0].quote);
		expect(paragraph.runs[0].bold).toBe(true);
		const reviewInspect = await run(provider, "office_inspect", {
			path: "reviewed.docx",
		});
		const second = await run(provider, "office_add_comments", {
			path: "reviewed.docx",
			sourceHash: reviewInspect.payload.sourceHash,
			outputPath: "reviewed-twice.docx",
			comments: [
				{
					paragraphNumber: 1,
					quote: "carefully",
					text: "Second review.",
				},
			],
		});
		expect(second.isError).toBe(false);
		expect(
			(await loadDocx(files.get("reviewed-twice.docx") as Uint8Array))
				.model.comments,
		).toHaveLength(2);
	});

	it("writes native PowerPoint slide comments which survive save and reopen", async () => {
		const original = new Uint8Array(
			await readFile(
				"src/features/chat-tools/office/fixtures/office-review.pptx",
			),
		);
		const { provider, files } = createFolder("slides.pptx", original);
		const inspected = await run(provider, "office_inspect", {
			path: "slides.pptx",
			limit: 1,
		});
		expect(inspected.isError).toBe(false);
		expect(inspected.payload.entries).toMatchObject([
			{
				slideNumber: 1,
				text: expect.stringContaining("Review this slide"),
			},
		]);
		const result = await run(provider, "office_add_comments", {
			path: "slides.pptx",
			sourceHash: inspected.payload.sourceHash,
			outputPath: "reviewed.pptx",
			comments: [{ slideNumber: 1, text: "Add a source." }],
		});
		expect(result.isError).toBe(false);
		expect(files.get("slides.pptx")).toEqual(original);
		const loaded = await loadPresentation("reviewed.pptx", {
			filesystem: {
				readFile: async () => files.get("reviewed.pptx") as Uint8Array,
				writeFile: async () => {},
			},
		});
		expect(
			manageComments(loaded, { action: "list" }).result.comments,
		).toMatchObject([
			{ slideIndex: 0, text: "Add a source.", author: "SEMOSS AI" },
		]);
		const review = await run(provider, "office_inspect", {
			path: "reviewed.pptx",
		});
		const again = await run(provider, "office_add_comments", {
			path: "reviewed.pptx",
			sourceHash: review.payload.sourceHash,
			outputPath: "reviewed-again.pptx",
			comments: [{ slideNumber: 1, text: "Second comment." }],
		});
		expect(again.isError).toBe(false);
		const twice = await loadPresentation("reviewed-again.pptx", {
			filesystem: {
				readFile: async () =>
					files.get("reviewed-again.pptx") as Uint8Array,
				writeFile: async () => {},
			},
		});
		expect(
			manageComments(twice, { action: "list" }).result.comments,
		).toHaveLength(2);
		const invalid = await run(provider, "office_add_comments", {
			path: "slides.pptx",
			sourceHash: inspected.payload.sourceHash,
			outputPath: "invalid.pptx",
			comments: [{ slideNumber: 99, text: "Invalid slide." }],
		});
		expect(invalid.isError).toBe(true);
		expect(files.has("invalid.pptx")).toBe(false);
	});

	it.each([
		{ sourceHash: "stale" },
		{ outputPath: "report.docx" },
		{ outputPath: "../reviewed.docx" },
		{ outputPath: "reviewed.pptx" },
		{
			comments: [
				{
					paragraphNumber: 2,
					quote: "review",
					text: "Missing paragraph",
				},
			],
		},
		{
			comments: [
				{ paragraphNumber: 1, quote: "absent", text: "Missing quote" },
			],
		},
		{ comments: [{ paragraphNumber: 1, quote: "review", text: "" }] },
		{ comments: [{ slideNumber: 1, text: "Wrong target kind" }] },
		{ comments: [] },
	])(
		"refuses invalid requests without creating a file: %j",
		async (override) => {
			const { provider, files } = createFolder(
				"report.docx",
				await sourceDocx(),
			);
			const inspected = await run(provider, "office_inspect", {
				path: "report.docx",
			});
			const result = await run(provider, "office_add_comments", {
				path: "report.docx",
				sourceHash: inspected.payload.sourceHash,
				outputPath: "reviewed.docx",
				comments: [
					{ paragraphNumber: 1, quote: "review", text: "Test" },
				],
				...override,
			});
			expect(result.isError).toBe(true);
			expect(provider.createBinary).not.toHaveBeenCalled();
			expect(files.size).toBe(1);
		},
	);

	it("checks the entire batch and refuses a previously existing output", async () => {
		const original = await sourceDocx();
		const { provider, files } = createFolder("report.docx", original);
		const inspected = await run(provider, "office_inspect", {
			path: "report.docx",
		});
		const args = {
			path: "report.docx",
			sourceHash: inspected.payload.sourceHash,
			outputPath: "reviewed.docx",
			comments: [
				{ paragraphNumber: 1, quote: "review", text: "Valid" },
				{ paragraphNumber: 99, quote: "review", text: "Invalid" },
			],
		};
		expect((await run(provider, "office_add_comments", args)).isError).toBe(
			true,
		);
		expect(provider.createBinary).not.toHaveBeenCalled();
		files.set("reviewed.docx", original);
		expect(
			(
				await run(provider, "office_add_comments", {
					...args,
					comments: args.comments.slice(0, 1),
				})
			).isError,
		).toBe(true);
		expect(files.get("reviewed.docx")).toEqual(original);
	});

	it("rejects a source changed during review and reports persistence errors", async () => {
		const { provider } = createFolder("report.docx", await sourceDocx());
		const inspected = await run(provider, "office_inspect", {
			path: "report.docx",
		});
		const args = {
			path: "report.docx",
			sourceHash: inspected.payload.sourceHash,
			outputPath: "reviewed.docx",
			comments: [{ paragraphNumber: 1, quote: "review", text: "Test" }],
		};
		const read = provider.readFile.bind(provider);
		let count = 0;
		provider.readFile = async (path) =>
			++count === 2
				? (new NodeBlob(["changed"]) as unknown as Blob)
				: read(path);
		expect(
			(await run(provider, "office_add_comments", args)).payload.error,
		).toContain("changed during review");
		expect(provider.createBinary).not.toHaveBeenCalled();
		provider.readFile = read;
		provider.createBinary = async () => {
			throw new Error("Save failed");
		};
		expect(
			(await run(provider, "office_add_comments", args)).payload.error,
		).toContain("Save failed");
	});

	it("rejects ambiguous Word quotes and verifies persisted bytes before reporting success", async () => {
		const { model } = await loadDocx(await sourceDocx());
		const paragraph = model.blocks[0];
		if (paragraph.type !== "paragraph")
			throw new Error("Expected paragraph");
		paragraph.runs = [{ text: "review and review" }];
		const { provider, files } = createFolder(
			"report.docx",
			await saveDocx(model),
		);
		const inspect = await run(provider, "office_inspect", {
			path: "report.docx",
		});
		const args = {
			path: "report.docx",
			sourceHash: inspect.payload.sourceHash,
			outputPath: "reviewed.docx",
			comments: [
				{ paragraphNumber: 1, quote: "review", text: "Ambiguous." },
			],
		};
		expect(
			(await run(provider, "office_add_comments", args)).payload.error,
		).toContain("exactly once");
		expect(provider.createBinary).not.toHaveBeenCalled();
		provider.createBinary = async (path) => {
			files.set(path, new Uint8Array([1, 2, 3]));
			return path;
		};
		expect(
			(
				await run(provider, "office_add_comments", {
					...args,
					comments: [
						{ paragraphNumber: 1, quote: "and", text: "Unique." },
					],
				})
			).payload.error,
		).toContain("Could not verify the saved copy");
	});
});
