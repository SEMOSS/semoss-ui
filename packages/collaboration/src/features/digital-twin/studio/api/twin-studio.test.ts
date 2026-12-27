import { afterEach, expect, it, vi } from "vitest";
import type { InsightActions } from "@/lib/pixel";
import { generateTwinAvatar } from "../../api/digital-twin";
import {
	getTwinScene,
	getTwinStudio,
	regenerateTwinScene,
	retryTwinStudio,
	saveTwinStudio,
} from "./twin-studio";

const run = vi.fn();
const actions = { run } as unknown as InsightActions;
const saved = {
	revision: "look-1",
	headshot: "SEVBRA==",
	body: "Qk9EWQ==",
	mood: "warm",
	scenes: [
		{ status: "ready", image: "V0FWRQ==" },
		{ status: "pending" },
		{ status: "failed" },
	],
};

function answer(output: unknown) {
	run.mockResolvedValueOnce({
		pixelReturn: [{ output, operationType: ["OPERATION"] }],
	});
}

afterEach(() => {
	run.mockReset();
	vi.unstubAllGlobals();
	vi.restoreAllMocks();
});

it("keeps a selected headshot out of the insight history when drawing a full body", async () => {
	answer({ image: saved.body });
	const body = await generateTwinAvatar(actions, undefined, 2, {
		stage: "body",
		mood: "calm",
		reference: saved.headshot,
	});
	expect(run).toHaveBeenCalledExactlyOnceWith(
		'META | WorkGenerateTwinAvatar(variant=[2], stage=["body"], mood=["calm"], reference=["SEVBRA=="]);',
	);
	expect(body?.url).toBe("data:image/png;base64,Qk9EWQ==");
});

it("requests just one private scene preview and distinguishes unfinished and empty galleries", async () => {
	answer({ index: 0, image: "V0FWRQ==" });
	expect(await getTwinScene(actions, 2)).toEqual({
		index: 0,
		image: "data:image/jpeg;base64,V0FWRQ==",
	});
	expect(run).toHaveBeenCalledExactlyOnceWith(
		"META | WorkGetTwinScene(start=[2]);",
	);
	answer({ pending: true });
	expect(await getTwinScene(actions, 0)).toEqual({ pending: true });
	answer({});
	expect(await getTwinScene(actions, 0)).toBeNull();
	answer({ index: 3, image: "V0FWRQ==" });
	await expect(getTwinScene(actions, 0)).rejects.toThrow();
});

it("distinguishes an empty studio from a saved look and polls without resending images", async () => {
	answer({});
	expect(await getTwinStudio(actions)).toBeNull();
	expect(run).toHaveBeenLastCalledWith("META | WorkGetTwinStudio();");
	answer(saved);
	const previous = await getTwinStudio(actions);
	expect(previous).toEqual({
		...saved,
		headshot: "data:image/png;base64,SEVBRA==",
		body: "data:image/png;base64,Qk9EWQ==",
		scenes: [
			{ status: "ready", image: "data:image/png;base64,V0FWRQ==" },
			{ status: "pending" },
			{ status: "failed" },
		],
	});
	answer({ unchanged: true });
	expect(await getTwinStudio(actions, previous)).toBe(previous);
	expect(run).toHaveBeenLastCalledWith(
		'META | WorkGetTwinStudio(revision=["look-1"], status=["ready,pending,failed"]);',
	);
});

it("rejects missing, inconsistent or malformed server results", async () => {
	for (const invalid of [
		{ unchanged: true },
		{ ...saved, mood: "private note" },
		{ ...saved, body: "" },
		{ ...saved, scenes: saved.scenes.slice(1) },
		{ ...saved, scenes: [{ status: "ready" }, ...saved.scenes.slice(1)] },
	]) {
		answer(invalid);
		await expect(getTwinStudio(actions)).rejects.toThrow();
	}
});

it("retries only the displayed revision and needs the refreshed studio in response", async () => {
	answer(saved);
	const retried = await retryTwinStudio(actions, saved.revision);
	expect(run).toHaveBeenCalledExactlyOnceWith(
		'META | WorkRetryTwinStudio(revision=["look-1"]);',
	);
	expect(retried.scenes[0]).toEqual({
		status: "ready",
		image: "data:image/png;base64,V0FWRQ==",
	});
	answer({});
	await expect(retryTwinStudio(actions, saved.revision)).rejects.toThrow();
});

it("sends just the revision and scene index and keeps a pending replacement's original image", async () => {
	answer({
		...saved,
		supportsRedraw: true,
		scenes: [
			{ status: "pending", image: "V0FWRQ==" },
			{ status: "ready", image: "REVTSw==", redrawFailed: true },
			{ status: "failed" },
		],
	});
	const updated = await regenerateTwinScene(actions, saved.revision, 0);
	expect(run).toHaveBeenCalledExactlyOnceWith(
		'META | WorkRegenerateTwinScene(revision=["look-1"], index=[0]);',
	);
	expect(updated.supportsRedraw).toBe(true);
	expect(updated.scenes).toEqual([
		{ status: "pending", image: "data:image/png;base64,V0FWRQ==" },
		{
			status: "ready",
			image: "data:image/png;base64,REVTSw==",
			redrawFailed: true,
		},
		{ status: "failed" },
	]);
	answer({});
	await expect(
		regenerateTwinScene(actions, saved.revision, 0),
	).rejects.toThrow();
});

it("saves just the bounded JPEG pair and mood together and requires a new thumbnail", async () => {
	const headshot = { file: new File(["head"], "head.png"), url: "blob:head" };
	const body = { file: new File(["body"], "body.png"), url: "blob:body" };
	vi.stubGlobal("createImageBitmap", async (file: File) => ({
		width: 1024,
		height: file === headshot.file ? 1024 : 1536,
		close: vi.fn(),
	}));
	vi.spyOn(HTMLCanvasElement.prototype, "getContext").mockImplementation(
		() => ({ drawImage: vi.fn() }) as unknown as CanvasRenderingContext2D,
	);
	// jsdom draws nothing, so use each canvas's final size in place of its encoded bytes.
	vi.spyOn(HTMLCanvasElement.prototype, "toDataURL").mockImplementation(
		function (this: HTMLCanvasElement, type) {
			expect(type).toBe("image/jpeg");
			return `data:image/jpeg;base64,${this.width}x${this.height}`;
		},
	);
	const thumbnail = { name: "Rob", image: "VEhVTUI=", hasStudio: true };
	answer(thumbnail);
	await expect(
		saveTwinStudio(actions, headshot, body, "playful"),
	).resolves.toEqual(thumbnail);
	expect(run).toHaveBeenCalledExactlyOnceWith(
		'META | WorkSaveTwinStudio(headshot=["512x512"], body=["512x768"], mood=["playful"]);',
	);
	answer({ name: "Rob" });
	await expect(
		saveTwinStudio(actions, headshot, body, "playful"),
	).rejects.toThrow();
});
