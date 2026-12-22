import { cleanup, render, screen, waitFor } from "@testing-library/react";
import { afterEach, describe, expect, it, vi } from "vitest";
import type { BuildTool } from "@/stores/assistant";
import {
	findToolScreenshots,
	readToolOutput,
} from "./assistant-screenshot-files";
import { AssistantScreenshots } from "./assistant-screenshots";

const getRoomAssetBase64 = vi.hoisted(() => vi.fn());
vi.mock("@/api/rooms", () => ({ getRoomAssetBase64 }));
vi.mock("@/hooks/use-assistant", () => ({
	useAssistant: (select: (state: { insightId: string }) => unknown) =>
		select({ insightId: "insight-1" }),
}));

const report = (label: string, path: string) =>
	[
		"ScreenshotApp OK",
		"url: http://localhost:9090/Monolith/public_home/p/portals/#/ | http: 200 | title: App",
		`viewport: 390x844 (${label}) | image: 390x844 jpeg 18 KB | captured: 16:27:05`,
		"console: 0 errors, 0 warnings",
		`saved: ${path}`,
	].join("\n");

const tool = (
	id: string,
	output: string,
	name = "ScreenshotApp",
): BuildTool => ({
	id,
	name,
	status: "COMPLETED",
	output,
	timestamp: "2026-12-21T15:00:00Z",
});

afterEach(() => {
	cleanup();
	getRoomAssetBase64.mockReset();
});

describe("findToolScreenshots", () => {
	it("reads the JSON envelope the tool really sends", () => {
		const envelope = JSON.stringify({
			SEMOSSMultimodalToolResponse: [
				{
					type: "text",
					text: report("desktop", "screenshots/shot-9.jpg"),
				},
				{ type: "image", image: ["screenshots/shot-9.jpg"] },
			],
		});
		expect(findToolScreenshots([tool("a", envelope)])).toEqual([
			{ toolId: "a", path: "screenshots/shot-9.jpg", label: "desktop" },
		]);
		expect(readToolOutput(envelope).text).toContain("ScreenshotApp OK");
		expect(readToolOutput("plain text")).toEqual({
			text: "plain text",
			images: [],
		});
	});

	it("finds the saved file and viewport of each screenshot", () => {
		expect(
			findToolScreenshots([
				tool("a", report("desktop", "screenshots/shot-1.jpg")),
				tool("b", report("mobile", "screenshots/shot-2.png")),
			]),
		).toEqual([
			{ toolId: "a", path: "screenshots/shot-1.jpg", label: "desktop" },
			{ toolId: "b", path: "screenshots/shot-2.png", label: "mobile" },
		]);
	});

	it("ignores other tools, failures and paths outside the screenshots folder", () => {
		expect(
			findToolScreenshots([
				tool(
					"a",
					report("desktop", "screenshots/shot-1.jpg"),
					"ReadFile",
				),
				tool("b", "Error: ScreenshotApp UNAVAILABLE: no browser"),
				tool("c", report("desktop", "../secrets/key.jpg")),
				tool("d", report("desktop", "other/shot.jpg")),
				tool("e", report("desktop", "screenshots/../x.jpg")),
			]),
		).toEqual([]);
	});
});

describe("AssistantScreenshots", () => {
	it("shows each screenshot as an image read from the room folder", async () => {
		getRoomAssetBase64.mockResolvedValue("QUJD");
		render(
			<AssistantScreenshots
				roomId="room-1"
				tools={[
					tool("a", report("desktop", "screenshots/shot-1.jpg")),
					tool("b", report("mobile", "screenshots/shot-2.jpg")),
				]}
			/>,
		);

		const mobile = await screen.findByAltText("Screenshot (mobile)");
		expect(mobile.getAttribute("src")).toBe("data:image/jpeg;base64,QUJD");
		await screen.findByAltText("Screenshot (desktop)");
		expect(getRoomAssetBase64).toHaveBeenCalledWith(
			"insight-1",
			"room-1",
			"screenshots/shot-1.jpg",
		);
	});

	it("says so when the image cannot be read, and renders nothing without a screenshot", async () => {
		getRoomAssetBase64.mockRejectedValue(new Error("gone"));
		const { container, rerender } = render(
			<AssistantScreenshots
				roomId="room-2"
				tools={[
					tool("a", report("desktop", "screenshots/missing.jpg")),
				]}
			/>,
		);
		await waitFor(() => screen.getByText("Not available"));

		rerender(<AssistantScreenshots roomId="room-2" tools={[]} />);
		expect(container.firstChild).toBeNull();
	});
});
