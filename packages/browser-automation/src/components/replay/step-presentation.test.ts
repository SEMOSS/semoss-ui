import { expect, it } from "vitest";
import { replayPreview, stepPresentation } from "./step-presentation";

it("masks both recorded and edited password values", () => {
	const step = { type: "TYPE", isPassword: true, text: "original" };
	expect(replayPreview(step)).toBe("••••••");
	expect(replayPreview(step, "replacement")).toBe("••••••");
});

it("preserves edits including clearing a recorded input", () => {
	const step = { type: "TYPE", text: "original" };
	expect(replayPreview(step)).toBe("original");
	expect(replayPreview(step, "replacement")).toBe("replacement");
	expect(replayPreview(step, "")).toBe("");
});

it("shows readable navigation and key details", () => {
	expect(
		replayPreview({ type: "NAVIGATE", url: "https://example.com" }),
	).toBe("https://example.com");
	expect(replayPreview({ type: "KEY", key: "Enter" })).toBe("Enter");
	expect(stepPresentation("wheel")).toEqual(stepPresentation("SCROLL"));
	expect(stepPresentation("selected-text-context")).toEqual(
		stepPresentation("CONTEXT"),
	);
});
