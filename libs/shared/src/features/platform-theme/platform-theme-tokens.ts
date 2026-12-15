/** How the token editor groups the colour tokens. */
export type PlatformThemeTokenGroup =
	| "surface"
	| "action"
	| "status"
	| "material"
	| "chart"
	| "sidebar";

/** One themable colour token from `@semoss/ui/globals.css`, with its defaults. */
export interface PlatformThemeToken {
	/** The variable name without `--`. */
	name: string;
	group: PlatformThemeTokenGroup;
	light: string;
	dark: string;
}

/**
 * Every colour token in `libs/ui/src/styles/globals.css`, with the values it ships. The token
 * editor lists these, and `platform-theme-tokens.test.ts` fails when `globals.css` gains, drops or
 * changes one, so the two cannot drift. Shadows are not colours and are left out.
 */
export const PLATFORM_THEME_TOKENS: readonly PlatformThemeToken[] = [
	{ name: "background", group: "surface", light: "#eef0f4", dark: "#0e0f13" },
	{ name: "foreground", group: "surface", light: "#1c1c1e", dark: "#f5f5f7" },
	{
		name: "card",
		group: "surface",
		light: "rgb(255 255 255 / 0.62)",
		dark: "rgb(50 50 58 / 0.66)",
	},
	{
		name: "card-foreground",
		group: "surface",
		light: "#1c1c1e",
		dark: "#f5f5f7",
	},
	{
		name: "card-solid",
		group: "surface",
		light: "#fafafb",
		dark: "#2b2c33",
	},
	{
		name: "popover",
		group: "surface",
		light: "rgb(255 255 255 / 0.88)",
		dark: "rgb(44 44 50 / 0.9)",
	},
	{
		name: "popover-foreground",
		group: "surface",
		light: "#1c1c1e",
		dark: "#f5f5f7",
	},
	{
		name: "muted",
		group: "surface",
		light: "rgb(118 118 128 / 0.12)",
		dark: "rgb(118 118 128 / 0.24)",
	},
	{
		name: "muted-foreground",
		group: "surface",
		light: "#5c5c63",
		dark: "#a1a1a8",
	},
	{
		name: "track",
		group: "surface",
		light: "rgb(118 118 128 / 0.2)",
		dark: "rgb(118 118 128 / 0.36)",
	},
	{
		name: "border",
		group: "surface",
		light: "rgb(60 60 67 / 0.16)",
		dark: "rgb(255 255 255 / 0.12)",
	},
	{
		name: "input",
		group: "surface",
		light: "rgb(60 60 67 / 0.58)",
		dark: "rgb(255 255 255 / 0.42)",
	},
	{ name: "primary", group: "action", light: "#1c1c1e", dark: "#f5f5f7" },
	{
		name: "primary-foreground",
		group: "action",
		light: "#ffffff",
		dark: "#1c1c1e",
	},
	{
		name: "secondary",
		group: "action",
		light: "rgb(118 118 128 / 0.14)",
		dark: "rgb(118 118 128 / 0.28)",
	},
	{
		name: "secondary-foreground",
		group: "action",
		light: "#1c1c1e",
		dark: "#f5f5f7",
	},
	{
		name: "accent",
		group: "action",
		light: "rgb(255 255 255 / 0.88)",
		dark: "rgb(255 255 255 / 0.14)",
	},
	{
		name: "accent-foreground",
		group: "action",
		light: "#1c1c1e",
		dark: "#f5f5f7",
	},
	{ name: "ring", group: "action", light: "#0a84ff", dark: "#0a84ff" },
	{ name: "destructive", group: "status", light: "#b80037", dark: "#ff9a94" },
	{
		name: "destructive-foreground",
		group: "status",
		light: "#ffffff",
		dark: "#1c1c1e",
	},
	{ name: "success", group: "status", light: "#1a6e31", dark: "#30d158" },
	{ name: "warning", group: "status", light: "#954b00", dark: "#ffb340" },
	{ name: "info", group: "status", light: "#0a5cc2", dark: "#7dc2ff" },
	{
		name: "control",
		group: "material",
		light: "rgb(255 255 255 / 0.6)",
		dark: "rgb(44 44 50 / 0.55)",
	},
	{
		name: "edge",
		group: "material",
		light: "rgb(255 255 255 / 0.85)",
		dark: "rgb(255 255 255 / 0.1)",
	},
	{
		name: "scrim",
		group: "material",
		light: "rgb(0 0 0 / 0.32)",
		dark: "rgb(0 0 0 / 0.55)",
	},
	{ name: "chart-1", group: "chart", light: "#4888fe", dark: "#5e9cfe" },
	{ name: "chart-2", group: "chart", light: "#d47304", dark: "#df8417" },
	{ name: "chart-3", group: "chart", light: "#0a9c9a", dark: "#22b3af" },
	{ name: "chart-4", group: "chart", light: "#b48409", dark: "#c29609" },
	{ name: "chart-5", group: "chart", light: "#877df4", dark: "#938bfe" },
	{ name: "chart-6", group: "chart", light: "#09a063", dark: "#08bb71" },
	{ name: "chart-7", group: "chart", light: "#b06cec", dark: "#be74ff" },
	{ name: "chart-8", group: "chart", light: "#fb486f", dark: "#fe5b7e" },
	{ name: "chart-9", group: "chart", light: "#2295cc", dark: "#43aad5" },
	{ name: "chart-10", group: "chart", light: "#669b02", dark: "#79b124" },
	{ name: "chart-11", group: "chart", light: "#a18962", dark: "#b29972" },
	{ name: "chart-12", group: "chart", light: "#e26748", dark: "#ef7354" },
	{ name: "chart-13", group: "chart", light: "#7a8da7", dark: "#8f9dba" },
	{
		name: "sidebar",
		group: "sidebar",
		light: "rgb(255 255 255 / 0.62)",
		dark: "rgb(50 50 58 / 0.66)",
	},
	{
		name: "sidebar-foreground",
		group: "sidebar",
		light: "#1c1c1e",
		dark: "#f5f5f7",
	},
	{
		name: "sidebar-accent",
		group: "sidebar",
		light: "rgb(255 255 255 / 0.88)",
		dark: "rgb(255 255 255 / 0.14)",
	},
	{
		name: "sidebar-accent-foreground",
		group: "sidebar",
		light: "#1c1c1e",
		dark: "#f5f5f7",
	},
	{
		name: "sidebar-border",
		group: "sidebar",
		light: "rgb(60 60 67 / 0.16)",
		dark: "rgb(255 255 255 / 0.12)",
	},
	{
		name: "sidebar-ring",
		group: "sidebar",
		light: "#0a84ff",
		dark: "#0a84ff",
	},
];

/** The names of {@link PLATFORM_THEME_TOKENS}, for checking an override's key. */
export const PLATFORM_THEME_TOKEN_NAMES: ReadonlySet<string> = new Set(
	PLATFORM_THEME_TOKENS.map((token) => token.name),
);
