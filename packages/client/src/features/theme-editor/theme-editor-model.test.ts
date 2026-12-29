import { describe, expect, it } from "vitest";
import { DEFAULT_PLATFORM_THEME } from "@semoss/shared";
import {
	buildThemeEditorPreviewVars,
	getUniqueThemeName,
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

describe("theme editor names", () => {
	it("keeps a free name and numbers a taken one", () => {
		expect(getUniqueThemeName("Acme copy", ["Acme"])).toBe("Acme copy");
		expect(
			getUniqueThemeName("Acme copy", ["Acme copy", "Acme copy 2"]),
		).toBe("Acme copy 3");
	});
});

describe("theme editor preview", () => {
	it("sets every token for the mode, overrides on top, and the dark image falls back", () => {
		const section = {
			...DEFAULT_PLATFORM_THEME.client,
			tokens: { light: { primary: "#123456" }, dark: {} },
			background: { image: "/light.svg", imageDark: "" },
		};
		const light = buildThemeEditorPreviewVars(section, "light") as Record<
			string,
			string
		>;
		const dark = buildThemeEditorPreviewVars(section, "dark") as Record<
			string,
			string
		>;
		expect(light["--primary"]).toBe("#123456");
		expect(light["--background"]).toBe("#eef0f4");
		expect(dark["--background"]).toBe("#0e0f13");
		expect(dark.backgroundImage).toBe('url("/light.svg")');
	});
});
