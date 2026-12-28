import { expect, it } from "vitest";
import { suggestedMood } from "./twin-studio-model";

it("prefers the owner's explicit voice and returns only a visual cue", () => {
	expect(
		suggestedMood("Direct with my team at Private Works.", "Welcoming."),
	).toBe("bold");
	expect(suggestedMood("Short paragraphs.", "A thoughtful reviewer.")).toBe(
		"calm",
	);
	expect(suggestedMood("", "FRIENDLY")).toBe("warm");
	expect(suggestedMood("A humorous aside.")).toBe("playful");
});

it("skips negative cues and makes no inference from unrelated text", () => {
	expect(
		suggestedMood("Never playful. Supportive with new colleagues."),
	).toBe("warm");
	expect(suggestedMood("Avoid funny language", "Confident")).toBe("bold");
	expect(
		suggestedMood("Not warm or bold", "Direction and strategy"),
	).toBeUndefined();
	expect(suggestedMood()).toBeUndefined();
});
