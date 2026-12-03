import { beforeEach, describe, expect, it, vi } from "vitest";
import { roomFilesBytesApi } from "./room-files-bytes.api";

const insight = vi.hoisted(() => ({ run: vi.fn() }));

vi.mock("@semoss/sdk/react", () => ({ Session: { insight } }));

/** What `Session.insight.run` resolves to for a pixel that worked. */
const ranWith = (output: unknown) => ({
	errors: [],
	insightId: "i1",
	pixelReturn: [{ output }],
});

/** The pixels run, in order. */
const pixels = () => insight.run.mock.calls.map(([pixel]) => String(pixel));

describe("roomFilesBytesApi", () => {
	beforeEach(() => {
		insight.run.mockReset();
	});

	it("writes bytes to the room's folder as base64", async () => {
		insight.run.mockResolvedValueOnce(ranWith([]));

		await roomFilesBytesApi.write(
			"room-1",
			"desktop/notes/deck.pptx",
			new Uint8Array([80, 75, 3, 4]),
		);

		expect(pixels()).toEqual([
			'META | SaveRoomAssetsBase64(roomId=["room-1"], filePath=["/desktop/notes/deck.pptx"], content=["<encode>UEsDBA==</encode>"], override=[true]);',
		]);
	});

	it("reads a file's bytes back, and an empty file as no bytes", async () => {
		insight.run
			.mockResolvedValueOnce(ranWith("UEsDBA=="))
			.mockResolvedValueOnce(ranWith(""));

		const bytes = await roomFilesBytesApi.read("room-1", "deck.pptx");
		const empty = await roomFilesBytesApi.read("room-1", "empty.txt");

		expect([...bytes]).toEqual([80, 75, 3, 4]);
		expect(empty.length).toBe(0);
		expect(pixels()[0]).toBe(
			'META | GetRoomAssetsBase64(roomId=["room-1"], filePath=["/deck.pptx"]);',
		);
	});

	it("throws the server's error", async () => {
		insight.run.mockResolvedValueOnce({
			errors: ["The filePath /nope.pptx does not exist"],
			insightId: "i1",
			pixelReturn: [],
		});

		await expect(
			roomFilesBytesApi.read("room-1", "nope.pptx"),
		).rejects.toThrow("The filePath /nope.pptx does not exist");
	});

	it("never sends a path a pixel cannot carry or the room keeps for itself", async () => {
		const bytes = new Uint8Array([1]);

		await expect(
			roomFilesBytesApi.write("room-1", 'a"b.txt', bytes),
		).rejects.toThrow("double quotes");
		await expect(
			roomFilesBytesApi.write("room-1", "MCP/pixel_mcp.json", bytes),
		).rejects.toThrow("room's own settings");
		await expect(roomFilesBytesApi.read("room-1", "/")).rejects.toThrow(
			"not Room Files itself",
		);
		await expect(
			roomFilesBytesApi.read('room"]);', "a.txt"),
		).rejects.toThrow("room's id");
		expect(insight.run).not.toHaveBeenCalled();
	});
});
