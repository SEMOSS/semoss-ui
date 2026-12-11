import { describe, expect, it } from "vitest";
import {
	listOverriddenTokens,
	removeThemeToken,
	setThemeToken,
} from "./theme-editor-model";

describe("theme editor tokens", () => {
	it("sets, lists and removes token overrides", () => {
		let tokens = setThemeToken(
			{ light: {}, dark: {} },
			"light",
			"primary",
			"#111",
		);
		tokens = setThemeToken(tokens, "dark", "ring", "#222");
		expect(listOverriddenTokens(tokens)).toEqual(["primary", "ring"]);
		tokens = removeThemeToken(tokens, "primary");
		expect(tokens).toEqual({ light: {}, dark: { ring: "#222" } });
	});
});
