import { expect, test } from "vitest";
import { normalizePromptContext } from "./prompt-library-context";

test.each(["<br>", "<br/>", "<br />", "<BR />"])(
	"normalizes the %s HTML break variant",
	(breakTag) => {
		expect(normalizePromptContext(`First${breakTag}Second`)).toBe(
			"First\nSecond",
		);
	},
);

test("preserves existing prompt text and line breaks", () => {
	expect(normalizePromptContext("First\nSecond")).toBe("First\nSecond");
});
