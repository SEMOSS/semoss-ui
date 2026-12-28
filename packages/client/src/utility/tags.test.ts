import { describe, expect, it } from "vitest";
import {
	getTagLabel,
	getTagTone,
	getTagVariant,
	normalizeTagArray,
} from "./tags";

describe("getTagTone", () => {
	it("gives one tag the same series slot every time, whatever its case or spacing", () => {
		expect(getTagTone("Finance")).toBe(getTagTone("finance"));
		expect(getTagTone("  open   source ")).toBe(getTagTone("open source"));
	});

	it("stays within the board's first eight series slots", () => {
		const tones = [
			"llm",
			"anthropic",
			"fast",
			"azure",
			"google",
			"hr",
			"claims",
			"legal",
		].map(getTagTone);
		for (const tone of tones) {
			expect(tone).toMatch(/^chart-[1-8]$/);
		}
	});
});

describe("normalizeTagArray", () => {
	it("reads one tag, a list, or nothing, and drops empty strings", () => {
		expect(normalizeTagArray(undefined)).toEqual([]);
		expect(normalizeTagArray("")).toEqual([]);
		expect(normalizeTagArray("a")).toEqual(["a"]);
		expect(normalizeTagArray(["a", "", "b"])).toEqual(["a", "b"]);
	});
});

describe("platform scope tags", () => {
	it("shows SYSTEM and Workspace_Project as neutral secondary badges in Title Case", () => {
		expect(getTagVariant("SYSTEM")).toBe("secondary");
		expect(getTagVariant("Workspace_Project")).toBe("secondary");
		expect(getTagVariant("claims")).toBe("tag");
		expect(getTagLabel("Workspace_Project")).toBe("Workspace Project");
		expect(getTagLabel("SYSTEM")).toBe("System");
		expect(getTagLabel("claims")).toBe("claims");
		expect(getTagTone("SYSTEM")).toBeUndefined();
	});
});
