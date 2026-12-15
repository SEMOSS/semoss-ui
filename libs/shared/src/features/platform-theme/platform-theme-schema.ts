import { safeHttpsUrl } from "@semoss/utility/browser";
import { isRecord } from "@semoss/utility/object";
import type {
	ClientTheme,
	ClientThemeCookiePolicy,
	ClientThemeFeatureFlags,
	ClientThemeHelpLink,
	CollaborationTheme,
	PlatformThemeApp,
	PlatformThemeBackground,
	PlatformThemeBaseFeatureFlags,
	PlatformThemeBrand,
	PlatformThemeLogin,
	PlatformThemeMap,
	PlatformThemeModes,
	PlaygroundAgentMode,
	PlaygroundTheme,
	PlaygroundThemeChat,
	PlaygroundThemeFeatureFlags,
	PlaygroundThemeNavigation,
} from "./platform-theme.types";
import { PLATFORM_THEME_TOKEN_NAMES } from "./platform-theme-tokens";

const HEX_COLOR = /^#[0-9a-f]{3,8}$/i;
const FUNCTION_COLOR =
	/^(?:rgba?|hsla?|oklch|oklab|lab|lch)\(\s*[-0-9.%\s,/a-z]*\)$/i;
const SERVER_PATH = /^\/(?!\/)[\w\-./~%?=&+]*$/;

/**
 * Keep a colour only when it is a hex or colour-function value, since it is written into a style
 * element and must not carry anything else.
 *
 * @param value - Any value.
 * @returns The trimmed colour, or empty text.
 */
export const sanitizePlatformThemeColor = (value: unknown): string => {
	if (typeof value !== "string" || value.length > 64) return "";
	const color = value.trim();
	if (HEX_COLOR.test(color)) return color;
	// a function colour holds only numbers, units and words such as `none` and `deg`
	if (FUNCTION_COLOR.test(color) && !/url|var|calc|expression/i.test(color)) {
		return color;
	}
	return "";
};

/**
 * Keep a link or image source only when it is an https URL or a path on this server.
 * Each lands in CSS `url("…")`, an `img` or an `href`, so quotes, backslashes and other schemes
 * are refused.
 *
 * @param value - Any value.
 * @returns The source, or empty text.
 */
export const sanitizePlatformThemeImage = (value: unknown): string => {
	if (typeof value !== "string" || !value) return "";
	if (value.length > 2048) return "";
	if (SERVER_PATH.test(value)) return value;
	const url = safeHttpsUrl(value);
	return url && !/["'\\\s()]/.test(url) ? url : "";
};

/**
 * Read text, or fall back.
 *
 * @param value - Any value.
 * @param fallback - Used when the value is not text.
 * @returns The text.
 */
const readText = (value: unknown, fallback = ""): string =>
	typeof value === "string" ? value : fallback;

/**
 * Read a boolean, or fall back.
 *
 * @param value - Any value.
 * @param fallback - Used when the value is not a boolean.
 * @returns The boolean.
 */
const readBoolean = (value: unknown, fallback: boolean): boolean =>
	typeof value === "boolean" ? value : fallback;

/**
 * Read a list, or an empty one.
 *
 * @param value - Any value.
 * @returns The list.
 */
const readList = <T>(value: unknown): T[] =>
	Array.isArray(value) ? (value as T[]) : [];

/**
 * Read a list of text, or an empty one.
 *
 * @param value - Any value.
 * @returns The text items.
 */
const readTextList = (value: unknown): string[] =>
	Array.isArray(value) && value.every((item) => typeof item === "string")
		? value
		: [];

/**
 * Read a record, or an empty one.
 *
 * @param value - Any value.
 * @returns The record.
 */
const readRecord = (value: unknown): Record<string, unknown> =>
	isRecord(value) ? value : {};

/**
 * Read every text value of a record, each with a default of empty text.
 *
 * @param value - Any value.
 * @param keys - The keys to read.
 * @returns A record with every key.
 */
const readTexts = <K extends string>(
	value: unknown,
	keys: readonly K[],
): Record<K, string> => {
	const record = readRecord(value);
	return Object.fromEntries(
		keys.map((key) => [key, readText(record[key])]),
	) as Record<K, string>;
};

/**
 * Read feature flags over defaults: only known keys with boolean values are kept.
 *
 * @param value - Any value.
 * @param defaults - The app's flags and their defaults.
 * @returns Every flag.
 */
const readFeatureFlags = <F extends PlatformThemeBaseFeatureFlags>(
	value: unknown,
	defaults: F,
): F => {
	const flags = readRecord(value);
	return Object.fromEntries(
		Object.entries(defaults).map(([key, fallback]) => [
			key,
			readBoolean(flags[key], fallback as boolean),
		]),
	) as unknown as F;
};

/**
 * Keep only known tokens with safe colours.
 *
 * @param value - The overrides for one mode.
 * @returns The overrides that can be written.
 */
const readTokens = (value: unknown): Record<string, string> => {
	const tokens: Record<string, string> = {};
	for (const [name, raw] of Object.entries(readRecord(value))) {
		const color = sanitizePlatformThemeColor(raw);
		if (PLATFORM_THEME_TOKEN_NAMES.has(name) && color) tokens[name] = color;
	}
	return tokens;
};

/**
 * Read the token overrides for both modes.
 *
 * @param value - Any value.
 * @returns The overrides; none by default.
 */
const readTokenModes = (
	value: unknown,
): PlatformThemeModes<Record<string, string>> => {
	const modes = readRecord(value);
	return { light: readTokens(modes.light), dark: readTokens(modes.dark) };
};

/**
 * Read a brand.
 *
 * @param value - Any value.
 * @param name - The app's default name.
 * @returns The brand.
 */
const readBrand = (value: unknown, name: string): PlatformThemeBrand => {
	const brand = readRecord(value);
	return {
		name: readText(brand.name).trim() || name,
		logo: sanitizePlatformThemeImage(brand.logo),
		logoDark: sanitizePlatformThemeImage(brand.logoDark),
		favicon: sanitizePlatformThemeImage(brand.favicon),
	};
};

/**
 * Read the client's help links: each needs a label and a safe URL.
 *
 * @param value - Any value.
 * @returns The links, in order.
 */
const readHelpLinks = (value: unknown): ClientThemeHelpLink[] =>
	readList<unknown>(value).flatMap((item) => {
		const link = readRecord(item);
		const label = readText(link.label).trim();
		const url = sanitizePlatformThemeImage(link.url);
		return label && url
			? [{ label, url, disabled: readBoolean(link.disabled, false) }]
			: [];
	});

/**
 * Read the client's cookie policies: each needs a name.
 *
 * @param value - Any value.
 * @returns The policies, in order.
 */
const readCookiePolicies = (value: unknown): ClientThemeCookiePolicy[] =>
	readList<unknown>(value).flatMap((item) => {
		const policy = readRecord(item);
		const name = readText(policy.name).trim();
		return name ? [{ name, html: readText(policy.html) }] : [];
	});

const AGENT_MODES: readonly PlaygroundAgentMode[] = [
	"off",
	"choice",
	"followsAgent",
	"agentOnly",
];

/**
 * Read the playground's chat group.
 *
 * @param value - Any value.
 * @returns The chat group.
 */
const readChat = (value: unknown): PlaygroundThemeChat => {
	const chat = readRecord(value);
	const defaults = readRecord(chat.defaults);
	const limit = chat.toolAutoExecutionLimit;
	const strategy = chat.compactionStrategy;
	const mode = defaults.mode;
	return {
		agentMode: AGENT_MODES.includes(chat.agentMode as PlaygroundAgentMode)
			? (chat.agentMode as PlaygroundAgentMode)
			: "off",
		defaults: {
			...(isRecord(defaults.model)
				? {
						model: defaults.model as unknown as PlaygroundThemeChat["defaults"]["model"],
					}
				: {}),
			...(typeof defaults.temperature === "number"
				? {
						temperature: Math.min(
							1,
							Math.max(0, defaults.temperature),
						),
					}
				: {}),
			...(mode === "chat" || mode === "agent" ? { mode } : {}),
			...(readText(defaults.agentId)
				? { agentId: readText(defaults.agentId) }
				: {}),
		},
		defaultTools: readList(chat.defaultTools),
		toolAutoExecutionLimit:
			typeof limit === "number" && limit >= 0 ? Math.floor(limit) : null,
		compactionStrategy:
			strategy === "SUMMARY" || strategy === "TOOL_PRUNE"
				? strategy
				: "AUTO",
		allowedFileTypes: readTextList(chat.allowedFileTypes),
		allowedUrlPrefixes: readTextList(chat.allowedUrlPrefixes),
		gracefulErrors: readList(chat.gracefulErrors),
	};
};

/**
 * Read the playground's navigation group.
 *
 * @param value - Any value.
 * @returns The navigation group.
 */
const readNavigation = (value: unknown): PlaygroundThemeNavigation => {
	const navigation = readRecord(value);
	return {
		// the navigation collapses completely, so it starts open
		expandedByDefault: readBoolean(navigation.expandedByDefault, true),
		chatHistoryDate: readBoolean(navigation.chatHistoryDate, false),
		headerItems: readList(navigation.headerItems),
		footerItems: readList(navigation.footerItems),
		...(isRecord(navigation.tour)
			? {
					tour: navigation.tour as PlaygroundThemeNavigation["tour"],
				}
			: {}),
	};
};

/**
 * Read a background.
 *
 * @param value - Any value.
 * @returns The background.
 */
const readBackground = (value: unknown): PlatformThemeBackground => {
	const background = readRecord(value);
	return {
		image: sanitizePlatformThemeImage(background.image),
		imageDark: sanitizePlatformThemeImage(background.imageDark),
	};
};

/**
 * Read the sign-in page's additions.
 *
 * @param value - Any value.
 * @returns The sign-in additions.
 */
const readLogin = (value: unknown): PlatformThemeLogin => {
	const login = readRecord(value);
	return {
		title: readText(login.title),
		message: readText(login.message),
	};
};

/** Each app's name until an admin sets one. */
export const PLATFORM_THEME_DEFAULT_NAMES: Record<PlatformThemeApp, string> = {
	client: "SEMOSS",
	playground: "Playground",
	collaboration: "Collaboration",
};

/** The client's feature flags until an admin changes them. */
export const CLIENT_DEFAULT_FEATURE_FLAGS: ClientThemeFeatureFlags = {
	enableDarkMode: true,
	showNameWithLogo: true,
};

/** The playground's feature flags until an admin changes them. */
export const PLAYGROUND_DEFAULT_FEATURE_FLAGS: PlaygroundThemeFeatureFlags = {
	enableDarkMode: true,
	enableModelSelect: true,
	enableAgent: true,
	enableSuggestions: true,
	enableRewrite: true,
	enablePromptOptimizer: true,
	hideToolsInIframe: false,
	hideChatHistory: false,
	enableKnowledgeMCP: true,
	allowEmbeddingOptions: true,
	showActivityLog: true,
	showPlatformLinks: true,
	enableFeedbackText: true,
	enableTableExport: false,
	enableTemperature: false,
	showSystemSkills: true,
	showSystemTools: true,
};

/** The collaboration app's feature flags until an admin changes them. */
export const COLLABORATION_DEFAULT_FEATURE_FLAGS: PlatformThemeBaseFeatureFlags =
	{
		enableDarkMode: true,
	};

/** Each app's feature flags and their defaults, for the theme editor. */
export const PLATFORM_THEME_DEFAULT_FEATURE_FLAGS: {
	[A in PlatformThemeApp]: PlatformThemeMap[A]["featureFlags"];
} = {
	client: CLIENT_DEFAULT_FEATURE_FLAGS,
	playground: PLAYGROUND_DEFAULT_FEATURE_FLAGS,
	collaboration: COLLABORATION_DEFAULT_FEATURE_FLAGS,
};

/** Each app's HTML keys, for the theme editor. */
export const PLATFORM_THEME_HTML_KEYS: {
	[A in PlatformThemeApp]: readonly (keyof PlatformThemeMap[A]["html"])[];
} = {
	client: [
		"banner",
		"cookieBanner",
		"cookieModalHeader",
		"cookieModalBody",
		"cookieNoticePage",
		"privacyNoticePage",
		"termsHeader",
		"terms",
	],
	playground: [
		"banner",
		"landing",
		"altLanding",
		"footer",
		"description",
		"fileDragDisclaimer",
	],
	collaboration: ["banner"],
};

/**
 * Read the parts every app shares.
 *
 * @param section - The app's raw section.
 * @param app - The app.
 * @returns The shared parts.
 */
const readBase = <A extends PlatformThemeApp>(
	section: Record<string, unknown>,
	app: A,
) => ({
	brand: readBrand(section.brand, PLATFORM_THEME_DEFAULT_NAMES[app]),
	background: readBackground(section.background),
	tokens: readTokenModes(section.tokens),
	featureFlags: readFeatureFlags(
		section.featureFlags,
		PLATFORM_THEME_DEFAULT_FEATURE_FLAGS[app],
	) as PlatformThemeMap[A]["featureFlags"],
	html: readTexts(
		section.html,
		PLATFORM_THEME_HTML_KEYS[app] as readonly string[],
	) as unknown as PlatformThemeMap[A]["html"],
	login: readLogin(section.login),
});

/**
 * Read the client's section.
 *
 * @param value - Any value.
 * @returns The section.
 */
const readClient = (value: unknown): ClientTheme => {
	const section = readRecord(value);
	const base = readBase(section, "client");
	return {
		...base,
		brand: {
			...base.brand,
			navName: readText(readRecord(section.brand).navName),
		},
		help: { links: readHelpLinks(readRecord(section.help).links) },
		cookies: {
			policies: readCookiePolicies(readRecord(section.cookies).policies),
		},
	};
};

/**
 * Read the playground's section.
 *
 * @param value - Any value.
 * @returns The section.
 */
const readPlayground = (value: unknown): PlaygroundTheme => {
	const section = readRecord(value);
	const base = readBase(section, "playground");
	const illustrations = readRecord(
		readRecord(section.background).illustrations,
	);
	const announcement = readRecord(section.announcement);
	return {
		...base,
		background: {
			...base.background,
			illustrations: {
				landing: sanitizePlatformThemeImage(illustrations.landing),
				landingDark: sanitizePlatformThemeImage(
					illustrations.landingDark,
				),
				workspace: sanitizePlatformThemeImage(illustrations.workspace),
				workspaceDark: sanitizePlatformThemeImage(
					illustrations.workspaceDark,
				),
				error: sanitizePlatformThemeImage(illustrations.error),
				errorDark: sanitizePlatformThemeImage(illustrations.errorDark),
			},
		},
		home: {
			altLandingKey: readText(readRecord(section.home).altLandingKey),
		},
		announcement: {
			key: readText(announcement.key).trim(),
			title: readText(announcement.title),
			content: readText(announcement.content),
		},
		navigation: readNavigation(section.navigation),
		chat: readChat(section.chat),
		knowledge: {
			defaultEmbedderId: readText(
				readRecord(section.knowledge).defaultEmbedderId,
			),
		},
	};
};

/**
 * Read the collaboration app's section.
 *
 * @param value - Any value.
 * @returns The section.
 */
const readCollaboration = (value: unknown): CollaborationTheme => {
	const section = readRecord(value);
	const base = readBase(section, "collaboration");
	const accent = readText(readRecord(section.brand).nameAccent).slice(0, 4);
	return {
		...base,
		brand: {
			...base.brand,
			nameAccent:
				accent && base.brand.name.includes(accent) ? accent : "",
		},
		email: {
			draftFolderName:
				readText(readRecord(section.email).draftFolderName).trim() ||
				`${base.brand.name} drafts`,
		},
	};
};

/** Each app's section reader. */
const READERS: {
	[A in PlatformThemeApp]: (value: unknown) => PlatformThemeMap[A];
} = {
	client: readClient,
	playground: readPlayground,
	collaboration: readCollaboration,
};

/**
 * Read one app's section on its own, as the build's theme and the editor need.
 *
 * @param app - The app.
 * @param value - The raw section, or anything else.
 * @returns The section, with defaults for anything missing or unsafe.
 */
export const parsePlatformThemeSection = <A extends PlatformThemeApp>(
	app: A,
	value: unknown,
): PlatformThemeMap[A] => READERS[app](value) as PlatformThemeMap[A];

/** Parsed themes, so one saved theme always reads as the same object. */
const parsed = new WeakMap<object, PlatformThemeMap>();

/** Stands in for every input that is not a version 2 theme, so they share one parse. */
const NO_THEME: Record<string, unknown> = {};

/**
 * Read a saved theme. Anything that is not a version 2 platform theme gives the defaults, which is
 * how themes from before the current design are reset. Every value is checked: a colour or image
 * that could carry anything but itself is dropped, and unknown keys are left out.
 *
 * @param value - The parsed `THEME_MAP`, or anything else.
 * @returns The theme, with defaults for each app; the same object for the same input.
 */
export const parsePlatformTheme = (value: unknown): PlatformThemeMap => {
	const raw = isRecord(value) && value.version === 2 ? value : NO_THEME;
	const cached = parsed.get(raw);
	if (cached) return cached;
	const theme: PlatformThemeMap = {
		version: 2,
		client: readClient(raw.client),
		playground: readPlayground(raw.playground),
		collaboration: readCollaboration(raw.collaboration),
	};
	parsed.set(raw, theme);
	return theme;
};

/**
 * Whether a saved theme is in the current shape. Older themes still load, as the defaults.
 *
 * @param value - The parsed `THEME_MAP`, or anything else.
 * @returns True for a version 2 theme.
 */
export const isPlatformTheme = (value: unknown): boolean =>
	isRecord(value) && value.version === 2;

/** The defaults for every app: what a server without a version 2 theme shows. */
export const DEFAULT_PLATFORM_THEME: PlatformThemeMap =
	parsePlatformTheme(null);
