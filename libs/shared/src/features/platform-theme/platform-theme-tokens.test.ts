import { describe, expect, it } from "vitest";
import { readFileSync } from "node:fs";
import { resolve } from "node:path";
import { PLATFORM_THEME_TOKENS } from "./platform-theme-tokens";

/** Read the colour tokens one block of `globals.css` declares. */
const readBlock = (css: string, selector: RegExp): Record<string, string> => {
	const body = css.match(selector)?.[1] ?? "";
	return Object.fromEntries(
		[...body.matchAll(/--([a-z0-9-]+):\s*([^;]+);/g)].map((m) => [
			m[1],
			m[2].trim(),
		]),
	);
};

describe("PLATFORM_THEME_TOKENS", () => {
	it("matches every colour token globals.css declares, in both modes", () => {
		const css = readFileSync(
			resolve(
				import.meta.dirname,
				"../../../../ui/src/styles/globals.css",
			),
			"utf8",
		);
		const light = readBlock(css, /:root\s*\{([^}]*)\}/);
		const dark = readBlock(css, /\.dark\s*\{([^}]*)\}/);
		for (const token of PLATFORM_THEME_TOKENS) {
			expect(light[token.name], `--${token.name} light`).toBe(
				token.light,
			);
			expect(dark[token.name], `--${token.name} dark`).toBe(token.dark);
		}
		const colours = Object.keys(light).filter(
			(name) => !/^(font|shadow|radius)/.test(name),
		);
		expect(colours.sort()).toEqual(
			PLATFORM_THEME_TOKENS.map((token) => token.name).sort(),
		);
	});
});
