/**
 * The one SEMOSS code theme. Shiki (`Code`, `CodeBlock`, Markdown fences) and Monaco
 * (`CodeEditor`, `CodeDiffEditor`) both build from the role table below, so a keyword, string, or
 * comment has the same colour on every code surface. The board names the roles: chart-1
 * keywords, chart-5 functions, chart-3 strings, muted comments, accent selection.
 *
 * Kept free of heavy runtime imports (Monaco is a type import): Shiki and Monaco each load only through the component that
 * uses them, so importing this file pulls in neither.
 */
import type * as monaco from "monaco-editor";
import { parseCssColor, tokenReader } from "@/lib/css-tokens";

/** The theme name registered with both Shiki and Monaco. */
export const CODE_THEME_NAME = "semoss";

/**
 * Syntax role → design token. Roles follow Shiki's css-variables scope groups: `function` also
 * covers types and attribute names, `constant` covers numbers and `support`, and `keyword` covers
 * storage modifiers and JSON keys. Change a colour here and every code surface follows.
 */
export const CODE_SYNTAX_TOKENS = {
	foreground: "foreground",
	keyword: "chart-1",
	function: "chart-5",
	string: "chart-3",
	comment: "muted-foreground",
	constant: "foreground",
	parameter: "foreground",
	punctuation: "foreground",
	link: "chart-1",
} as const;

/** One of the code theme's syntax roles. */
export type CodeSyntaxRole = keyof typeof CODE_SYNTAX_TOKENS;

const cssVar = (role: CodeSyntaxRole) => `var(--${CODE_SYNTAX_TOKENS[role]})`;

/**
 * `variableDefaults` for Shiki's `createCssVariablesTheme`. Every colour is a CSS variable, so
 * highlighted HTML repaints with the light/dark class and is never re-highlighted.
 */
export const CODE_SHIKI_VARIABLES: Record<string, string> = {
	foreground: cssVar("foreground"),
	background: "transparent",
	"token-keyword": cssVar("keyword"),
	"token-function": cssVar("function"),
	"token-string": cssVar("string"),
	"token-string-expression": cssVar("string"),
	"token-comment": cssVar("comment"),
	"token-constant": cssVar("constant"),
	"token-parameter": cssVar("parameter"),
	"token-punctuation": cssVar("punctuation"),
	"token-link": cssVar("link"),
};

/**
 * Monarch token prefixes per role, mirroring the Shiki scopes above. Monaco matches rules by
 * prefix (`keyword` covers `keyword.sql`), and the more specific `string.key.json` wins over
 * `string`. Every common token is listed so nothing falls back to `vs`/`vs-dark` colours that
 * Shiki never shows.
 */
const MONACO_SCOPES: Record<Exclude<CodeSyntaxRole, "link">, string[]> = {
	foreground: ["", "identifier", "variable", "tag", "metatag"],
	keyword: ["keyword", "storage", "string.key.json", "annotation"],
	function: [
		"predefined",
		"function",
		"entity.name.function",
		"support.function",
		"type",
		"type.identifier",
		"attribute.name",
	],
	string: ["string", "attribute.value", "regexp"],
	comment: ["comment"],
	constant: ["number", "constant"],
	parameter: ["variable.parameter"],
	punctuation: ["delimiter", "operator"],
};

const toHexByte = (value: number) =>
	Math.round(Math.min(255, Math.max(0, value)))
		.toString(16)
		.padStart(2, "0");

/**
 * Monaco only reads `#rrggbb` and `#rrggbbaa`, while the tokens are written as hex or
 * `rgb(r g b / a)`. Returns undefined for anything else, so an unreadable token leaves Monaco's
 * own colour in place rather than breaking the theme. `alpha` scales the token's own alpha.
 */
export function toMonacoColor(value: string, alpha = 1): string | undefined {
	const color = parseCssColor(value);
	if (!color) {
		return undefined;
	}

	const opacity = color.alpha * alpha;
	return `#${color.channels.map(toHexByte).join("")}${opacity < 1 ? toHexByte(opacity * 255) : ""}`;
}

/**
 * Builds the Monaco theme from the tokens in effect at `element`: the syntax roles shared with
 * Shiki, an `accent` selection on the `background` frame, `popover` widgets on the glass edge,
 * and the diff washes (`success`/`destructive` at 10% per line, 20% per changed run, a hatched
 * gap). Monaco cannot read CSS variables, so this runs again whenever light/dark changes.
 */
export function readCodeEditorTheme(
	element: HTMLElement,
	dark: boolean,
): monaco.editor.IStandaloneThemeData {
	const token = tokenReader(element);
	const role = (name: CodeSyntaxRole) => token(CODE_SYNTAX_TOKENS[name]);

	const rules: monaco.editor.ITokenThemeRule[] = [];
	for (const [name, scopes] of Object.entries(MONACO_SCOPES)) {
		// Token rules take six hex digits with no `#` and no alpha.
		const foreground = toMonacoColor(role(name as CodeSyntaxRole))?.slice(
			1,
			7,
		);
		if (foreground) {
			for (const scope of scopes) {
				rules.push({ token: scope, foreground });
			}
		}
	}

	const colorEntries: [string, string, number?][] = [
		["editor.background", token("background")],
		["editor.foreground", role("foreground")],
		["editorCursor.foreground", role("foreground")],
		["editor.selectionBackground", token("accent")],
		["editor.inactiveSelectionBackground", token("accent"), 0.6],
		["editorLineNumber.foreground", token("muted-foreground"), 0.7],
		["editorLineNumber.activeForeground", role("foreground")],
		["editorGutter.background", token("background")],
		["editorWidget.background", token("popover")],
		["editorWidget.border", token("glass-edge")],
		["editorHoverWidget.background", token("popover")],
		["editorHoverWidget.border", token("glass-edge")],
		["editorSuggestWidget.background", token("popover")],
		["editorSuggestWidget.border", token("glass-edge")],
		["editorSuggestWidget.foreground", role("foreground")],
		["editorSuggestWidget.selectedBackground", token("accent")],
		["editorSuggestWidget.highlightForeground", role("foreground")],
		["list.hoverBackground", token("muted")],
		["scrollbarSlider.background", token("border")],
		["scrollbarSlider.hoverBackground", token("muted-foreground"), 0.4],
		["scrollbarSlider.activeBackground", token("muted-foreground"), 0.6],
		["diffEditor.insertedLineBackground", token("success"), 0.1],
		["diffEditor.insertedTextBackground", token("success"), 0.2],
		["diffEditor.removedLineBackground", token("destructive"), 0.1],
		["diffEditor.removedTextBackground", token("destructive"), 0.2],
		["diffEditor.diagonalFill", token("muted-foreground"), 0.1],
	];
	const colors: Record<string, string> = {};
	for (const [key, value, alpha] of colorEntries) {
		const color = toMonacoColor(value, alpha);
		if (color) {
			colors[key] = color;
		}
	}

	return { base: dark ? "vs-dark" : "vs", inherit: true, rules, colors };
}
