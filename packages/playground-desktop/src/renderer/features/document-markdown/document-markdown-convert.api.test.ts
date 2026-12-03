import { beforeEach, describe, expect, it, vi } from "vitest";
import { convertDocumentToMarkdown } from "./document-markdown-convert.api";

const insight = vi.hoisted(() => ({
	upload: vi.fn(),
	run: vi.fn(),
}));

vi.mock("@semoss/sdk/react", () => ({ Session: { insight } }));

/** What `Session.insight.run` resolves to for a pixel that worked. */
const ranWith = (output: unknown) => ({
	errors: [],
	insightId: "i1",
	pixelReturn: [{ output }],
});

/** The pixels run, in order. */
const pixels = () => insight.run.mock.calls.map(([pixel]) => String(pixel));

describe("convertDocumentToMarkdown", () => {
	beforeEach(() => {
		insight.upload.mockReset();
		insight.run.mockReset();
		insight.upload.mockResolvedValue([
			{
				fileName: "desktop-doc-1.docx",
				fileLocation: "/desktop-doc-1.docx",
			},
		]);
	});

	it("uploads, converts with Docling, and deletes the upload", async () => {
		insight.run
			.mockResolvedValueOnce(ranWith([{ output: "# Plan" }]))
			.mockResolvedValueOnce(ranWith(true));

		const text = await convertDocumentToMarkdown(
			new TextEncoder().encode("PK"),
			"docx",
		);

		expect(text).toBe("# Plan");
		const [file] = insight.upload.mock.calls[0] ?? [];
		expect((file as File).name).toMatch(/^desktop-doc-.+\.docx$/);
		const [convert, remove] = pixels();
		expect(convert).toContain("get_document_markdown");
		expect(convert).toContain(btoa("desktop-doc-1.docx"));
		expect(remove).toBe(
			'META | DeleteInsightAssets(filePath=["/desktop-doc-1.docx"]);',
		);
	});

	it("deletes the upload even when the conversion fails", async () => {
		insight.run
			.mockResolvedValueOnce({
				errors: [
					"Traceback (most recent call last):\n  ...\nDocumentInputError: Document text extraction requires Docling.",
				],
				insightId: "i1",
				pixelReturn: [],
			})
			.mockResolvedValueOnce(ranWith(true));

		await expect(
			convertDocumentToMarkdown(new Uint8Array([1]), "pdf"),
		).rejects.toThrow(
			"DocumentInputError: Document text extraction requires Docling.",
		);
		expect(pixels()[1]).toContain("DeleteInsightAssets");
	});

	it("explains when the server runs no Python", async () => {
		insight.run
			.mockRejectedValueOnce(
				new Error("Python terminal has been disabled."),
			)
			.mockResolvedValueOnce(ranWith(true));

		await expect(
			convertDocumentToMarkdown(new Uint8Array([1]), "xlsx"),
		).rejects.toThrow(
			"Document extraction requires Python, which is disabled on this instance.",
		);
	});

	it("never deletes without a file name from the upload", async () => {
		insight.upload.mockResolvedValue([{ fileName: "", fileLocation: "" }]);

		await expect(
			convertDocumentToMarkdown(new Uint8Array([1]), "docx"),
		).rejects.toThrow("did not say where");
		expect(insight.run).not.toHaveBeenCalled();
	});
});
