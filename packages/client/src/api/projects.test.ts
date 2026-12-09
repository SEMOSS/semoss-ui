import { describe, expect, it, vi } from "vitest";
import { updateAppFromZip } from "./projects";

vi.mock("@semoss/i18n", () => ({
	getI18n: () => ({ t: (key: string) => key }),
}));

const file = new File(["app"], "original.zip", { type: "application/zip" });
const steps = [
	"DeleteAsset",
	"UnzipFile",
	"CompileAppReactors",
	"PublishProject",
];

function mockInsight(failingStep?: string, message = `${failingStep} failed`) {
	return {
		run: vi.fn(async (pixel: string) => ({
			insightId: "insight-1",
			errors:
				failingStep && pixel.startsWith(failingStep) ? [message] : [],
			pixelReturn: [],
		})),
		upload: vi.fn().mockResolvedValue([
			{
				fileName: "stored.zip",
				fileLocation: "version/assets/stored.zip",
			},
		]),
	};
}

describe("updateAppFromZip", () => {
	it("uploads under version/assets and unpacks the stored filename relative to that folder", async () => {
		const insight = mockInsight();
		await updateAppFromZip(insight, "project-1", file);

		expect(insight.upload).toHaveBeenCalledExactlyOnceWith(
			[file],
			"project-1",
			"version/assets/",
		);
		const pixels = insight.run.mock.calls.map(([pixel]) => pixel);
		expect(pixels.map((pixel) => pixel.split("(")[0])).toEqual(steps);
		expect(pixels[0]).toContain('filePath=["version/assets/"]');
		expect(pixels[1]).toBe(
			'UnzipFile(filePath=["stored.zip"], space=["project-1"]);',
		);
	});

	it("can retry an update after the previous upload left the assets directory absent", async () => {
		const insight = mockInsight(
			"DeleteAsset",
			"Could not find any of the files passed in to delete",
		);

		await updateAppFromZip(insight, "project-1", file);
		expect(insight.run).toHaveBeenLastCalledWith(
			expect.stringContaining("PublishProject("),
		);
	});

	it("stops before extraction if the upload returns no file", async () => {
		const insight = mockInsight();
		insight.upload.mockResolvedValue([]);

		await expect(
			updateAppFromZip(insight, "project-1", file),
		).rejects.toThrow("common:fileExplorer.toasts.uploadFailed");
		expect(insight.run).toHaveBeenCalledTimes(1);
	});

	it.each(steps)(
		"stops and surfaces the error returned by %s",
		async (step) => {
			const insight = mockInsight(step);

			await expect(
				updateAppFromZip(insight, "project-1", file),
			).rejects.toThrow(`${step} failed`);
			expect(insight.run).toHaveBeenCalledTimes(steps.indexOf(step) + 1);
			if (step === "DeleteAsset")
				expect(insight.upload).not.toHaveBeenCalled();
		},
	);
});
