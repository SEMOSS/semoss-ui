import { describe, expect, it, vi } from "vitest";
import {
	getFileExplorerAdapter,
	scopeFileExplorerAdapter,
} from "@semoss/shared";
import { AssetFolderProvider } from "./asset-folder";

describe("creating reviewed binary assets", () => {
	it("passes the no-overwrite option and uses the server's actual collision name", async () => {
		const run = vi.fn(async () => [
			{
				requestedPath: "reviews/reviewed.docx",
				savedPath: "reviews/reviewed (2).docx",
				renamed: true,
			},
		]);
		const assets = getFileExplorerAdapter({ type: "INSIGHT" });
		const provider = new AssetFolderProvider(
			{ assets, spaceName: "Room Files", reservedNames: ["mcp"] },
			run,
			"reviews",
		);
		expect(
			await provider.createBinary(
				"reviewed.docx",
				new Uint8Array([0, 255, 128]),
			),
		).toBe("reviewed (2).docx");
		expect(run).toHaveBeenCalledWith(
			'SaveInsightAssetsBase64(filePath=["/reviews/reviewed.docx"], content=["<encode>AP+A</encode>"], override=[false]);',
		);
		// Scoping must forward the new option instead of silently reverting to overwrite.
		expect(
			scopeFileExplorerAdapter(assets, "/reviews").save(
				"/reviewed.docx",
				"AA==",
				true,
				false,
			),
		).toContain("override=[false]");
	});

	it("refuses reserved paths before making any backend request", async () => {
		const run = vi.fn();
		const provider = new AssetFolderProvider(
			{
				assets: getFileExplorerAdapter({ type: "INSIGHT" }),
				spaceName: "Room Files",
				reservedNames: ["mcp", ".git", ".admin"],
			},
			run,
			"",
		);
		await expect(
			provider.createBinary("mcp/reviewed.docx", new Uint8Array()),
		).rejects.toThrow("Nothing exists");
		expect(run).not.toHaveBeenCalled();
	});

	it.each([true, [], [{ savedPath: "outside/reviewed.docx" }]])(
		"does not claim success for an unconfirmed or out-of-scope response: %j",
		async (output) => {
			const provider = new AssetFolderProvider(
				{
					assets: getFileExplorerAdapter({ type: "INSIGHT" }),
					spaceName: "Room Files",
					reservedNames: [],
				},
				async () => output,
				"reviews",
			);
			await expect(
				provider.createBinary("reviewed.docx", new Uint8Array()),
			).rejects.toThrow();
		},
	);
});
