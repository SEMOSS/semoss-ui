import { sanitizeHtml } from "@semoss/utility/html";
import { isRecord } from "@semoss/utility/object";
import {
	sanitizeCssColor,
	sanitizeImageSource,
} from "@semoss/utility/sanitize";
import type { Engine } from "../../types";
import type {
	ClientTheme,
	CollaborationTheme,
	PlatformAppTheme,
	PlatformThemeApp,
	PlatformThemeMap,
	PlaygroundTheme,
} from "./platform-theme.types";
import { PLATFORM_THEME_TOKENS } from "./platform-theme-tokens";

/** The names of the themable tokens, for checking an override's key. */
const TOKEN_NAMES: ReadonlySet<string> = new Set(
	PLATFORM_THEME_TOKENS.map((token) => token.name),
);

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
 * Read a list, or an empty one. Its items are still unchecked: each caller reads them.
 *
 * @param value - Any value.
 * @returns The list.
 */
const readList = (value: unknown): unknown[] =>
	Array.isArray(value) ? value : [];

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
 * Read admin-authored HTML, with anything that could run script removed, since every app puts it
 * into the page as is (banners, notices, the sign-in message, the announcement).
 *
 * @param value - Any value.
 * @returns The sanitized HTML, or empty text.
 */
const readHtml = (value: unknown): string => sanitizeHtml(value);

/**
 * Read every HTML value of a record, each sanitized, with a default of empty text.
 *
 * @param value - Any value.
 * @param keys - The keys to read.
 * @returns A record with every key.
 */
const readHtmls = <K extends string>(
	value: unknown,
	keys: readonly K[],
): Record<K, string> => {
	const record = readRecord(value);
	return Object.fromEntries(
		keys.map((key) => [key, readHtml(record[key])]),
	) as Record<K, string>;
};

/**
 * Read feature flags over defaults: only known keys with boolean values are kept.
 *
 * @param value - Any value.
 * @param defaults - The app's flags and their defaults.
 * @returns Every flag.
 */
const readFeatureFlags = <F extends PlatformAppTheme["featureFlags"]>(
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
		const color = sanitizeCssColor(raw);
		if (TOKEN_NAMES.has(name) && color) tokens[name] = color;
	}
	return tokens;
};

/**
 * Read the token overrides for both modes.
 *
 * @param value - Any value.
 * @returns The overrides; none by default.
 */
const readTokenModes = (value: unknown): PlatformAppTheme["tokens"] => {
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
const readBrand = (value: unknown, name: string): PlatformAppTheme["brand"] => {
	const brand = readRecord(value);
	return {
		name: readText(brand.name).trim() || name,
		logo: sanitizeImageSource(brand.logo),
		logoDark: sanitizeImageSource(brand.logoDark),
		favicon: sanitizeImageSource(brand.favicon),
	};
};

/**
 * Read the client's help links: each needs a label and a safe URL.
 *
 * @param value - Any value.
 * @returns The links, in order.
 */
const readHelpLinks = (value: unknown): ClientTheme["help"]["links"] =>
	readList(value).flatMap((item) => {
		const link = readRecord(item);
		const label = readText(link.label).trim();
		const url = sanitizeImageSource(link.url);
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
const readCookiePolicies = (
	value: unknown,
): ClientTheme["cookies"]["policies"] =>
	readList(value).flatMap((item) => {
		const policy = readRecord(item);
		const name = readText(policy.name).trim();
		return name ? [{ name, html: readHtml(policy.html) }] : [];
	});

/**
 * Read a sidebar link: a hash route in this app, or a safe link or embed source.
 *
 * @param value - Any value.
 * @returns The link, or empty text.
 */
const readNavUrl = (value: unknown): string =>
	typeof value === "string" && /^#\/[\w\-./~%?=&+]*$/.test(value)
		? value
		: sanitizeImageSource(value);

/**
 * Read the playground's custom sidebar items: each needs a name and a path, and every link and
 * icon must be safe, since they land in an `href`, an iframe and an `img`.
 *
 * @param value - Any value.
 * @returns The items, in order.
 */
const readNavItems = (
	value: unknown,
): PlaygroundTheme["navigation"]["headerItems"] =>
	readList(value).flatMap((entry) => {
		const item = readRecord(entry);
		const name = readText(item.name).trim();
		const path = readText(item.path).trim();
		if (!name || !path) return [];
		const iconDark = sanitizeImageSource(item.iconDark);
		const tooltip = readText(item.tooltip);
		return [
			{
				name,
				path,
				icon: sanitizeImageSource(item.icon),
				url: readNavUrl(item.url),
				embed: readBoolean(item.embed, false),
				...(iconDark ? { iconDark } : {}),
				...(tooltip ? { tooltip } : {}),
			},
		];
	});

const TOUR_PLACEMENTS = ["top", "bottom", "left", "right"] as const;

/**
 * Read custom tour steps: each needs the path of the item it points at.
 *
 * @param value - Any value.
 * @returns The steps, in order.
 */
const readTourSteps = (
	value: unknown,
): NonNullable<PlaygroundTheme["navigation"]["tour"]>["customSteps"] =>
	readList(value).flatMap((entry) => {
		const step = readRecord(entry);
		const navItemPath = readText(step.navItemPath).trim();
		const placement = TOUR_PLACEMENTS.find(
			(item) => item === step.placement,
		);
		return navItemPath
			? [
					{
						navItemPath,
						title: readText(step.title),
						content: readText(step.content),
						...(placement ? { placement } : {}),
					},
				]
			: [];
	});

/**
 * Read the product tour. Only the keys a theme sets are kept, so a missing one keeps its default.
 *
 * @param value - Any value.
 * @returns The tour, or undefined when the theme sets none.
 */
const readTour = (
	value: unknown,
): PlaygroundTheme["navigation"]["tour"] | undefined => {
	if (!isRecord(value)) return undefined;
	const overrides = Object.entries(readRecord(value.stepOverrides)).flatMap(
		([target, entry]) => {
			if (!isRecord(entry)) return [];
			const title = readText(entry.title);
			const content = readText(entry.content);
			return [
				[
					target,
					{
						...(title ? { title } : {}),
						...(content ? { content } : {}),
					},
				] as const,
			];
		},
	);
	return {
		...(typeof value.show === "boolean" ? { show: value.show } : {}),
		...(Array.isArray(value.excludedSteps)
			? { excludedSteps: readTextList(value.excludedSteps) }
			: {}),
		...(Array.isArray(value.customSteps)
			? { customSteps: readTourSteps(value.customSteps) }
			: {}),
		...(Array.isArray(value.trailingCustomSteps)
			? { trailingCustomSteps: readTourSteps(value.trailingCustomSteps) }
			: {}),
		...(overrides.length
			? { stepOverrides: Object.fromEntries(overrides) }
			: {}),
	};
};

const TOOL_TYPES = [
	"PROJECT",
	"STORAGE",
	"DATABASE",
	"FUNCTION",
	"MODEL",
	"VECTOR",
] as const;

/**
 * Read the tools every new room starts with: each needs a known type and an id.
 *
 * @param value - Any value.
 * @returns The tools, in order.
 */
const readDefaultTools = (
	value: unknown,
): PlaygroundTheme["chat"]["defaultTools"] =>
	readList(value).flatMap((entry) => {
		const tool = readRecord(entry);
		const type = TOOL_TYPES.find((item) => item === tool.type);
		const id = readText(tool.id).trim();
		return type && id ? [{ type, id, name: readText(tool.name) }] : [];
	});

/**
 * Read the friendly error messages: each needs a pattern and either a message key or text.
 *
 * @param value - Any value.
 * @returns The messages, in order.
 */
const readGracefulErrors = (
	value: unknown,
): PlaygroundTheme["chat"]["gracefulErrors"] =>
	readList(value).flatMap<PlaygroundTheme["chat"]["gracefulErrors"][number]>(
		(entry) => {
			const error = readRecord(entry);
			const pattern = readText(error.pattern);
			const errorKey = readText(error.errorKey);
			const text = readText(error.text);
			if (!pattern) return [];
			if (errorKey) return [{ pattern, errorKey }];
			return text ? [{ pattern, text }] : [];
		},
	);

const ENGINE_TYPES = [
	"MODEL",
	"STORAGE",
	"DATABASE",
	"FUNCTION",
	"VECTOR",
	"GUARDRAIL",
] as const;

/**
 * Whether a value is an engine: the editor saves the whole engine, so the rest is kept as is.
 *
 * @param value - Any value.
 * @returns True when it has an id, a name and a known type.
 */
const isEngine = (value: unknown): value is Engine =>
	isRecord(value) &&
	typeof value.engine_id === "string" &&
	value.engine_id !== "" &&
	typeof value.engine_name === "string" &&
	ENGINE_TYPES.some((type) => type === value.engine_type);

const AGENT_MODES: readonly PlaygroundTheme["chat"]["agentMode"][] = [
	"off",
	"choice",
	"followsAgent",
	"agentOnly",
];

/**
 * Read the playground's pre-chat tool, keeping only the fields the server reads and only when each
 * has the right type.
 *
 * @param value - Any value.
 * @returns The tool, or null when there is no tool name.
 */
const readPreChatTool = (
	value: unknown,
): PlaygroundTheme["chat"]["preChatTool"] => {
	const record = readRecord(value);
	const tool = readText(record.tool).trim();
	if (!tool) {
		return null;
	}
	const toolboxId = readText(record.toolboxId).trim();
	const maxChars = record.maxChars;
	return {
		tool,
		...(toolboxId ? { toolboxId } : {}),
		...(Object.keys(readRecord(record.args)).length
			? { args: readRecord(record.args) }
			: {}),
		...(typeof maxChars === "number" &&
		Number.isFinite(maxChars) &&
		maxChars > 0
			? { maxChars: Math.floor(maxChars) }
			: {}),
	};
};

/**
 * Read the playground's chat group.
 *
 * @param value - Any value.
 * @returns The chat group.
 */
const readChat = (value: unknown): PlaygroundTheme["chat"] => {
	const chat = readRecord(value);
	const defaults = readRecord(chat.defaults);
	const limit = chat.toolAutoExecutionLimit;
	const strategy = chat.compactionStrategy;
	const mode = defaults.mode;
	return {
		agentMode:
			AGENT_MODES.find((item) => item === chat.agentMode) ?? "choice",
		defaults: {
			...(isEngine(defaults.model) ? { model: defaults.model } : {}),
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
		defaultTools: readDefaultTools(chat.defaultTools),
		toolAutoExecutionLimit:
			typeof limit === "number" && limit >= 0 ? Math.floor(limit) : null,
		compactionStrategy:
			strategy === "SUMMARY" || strategy === "TOOL_PRUNE"
				? strategy
				: "AUTO",
		allowedFileTypes: readTextList(chat.allowedFileTypes),
		allowedUrlPrefixes: readTextList(chat.allowedUrlPrefixes),
		gracefulErrors: readGracefulErrors(chat.gracefulErrors),
		// read only by the server, which checks each value itself, so they are kept as written
		globalSystemPrompt: readText(chat.globalSystemPrompt),
		systemPromptVars: Object.fromEntries(
			Object.entries(readRecord(chat.systemPromptVars)).filter(
				([, text]) => typeof text === "string",
			),
		) as Record<string, string>,
		hideSystemMessages: readBoolean(chat.hideSystemMessages, false),
		preChatTool: readPreChatTool(chat.preChatTool),
	};
};

/**
 * Read the playground's navigation group.
 *
 * @param value - Any value.
 * @returns The navigation group.
 */
const readNavigation = (value: unknown): PlaygroundTheme["navigation"] => {
	const navigation = readRecord(value);
	const tour = readTour(navigation.tour);
	return {
		// the navigation collapses completely, so it starts open
		expandedByDefault: readBoolean(navigation.expandedByDefault, true),
		chatHistoryDate: readBoolean(navigation.chatHistoryDate, false),
		headerItems: readNavItems(navigation.headerItems),
		footerItems: readNavItems(navigation.footerItems),
		...(tour ? { tour } : {}),
	};
};

/**
 * Read a background.
 *
 * @param value - Any value.
 * @returns The background.
 */
const readBackground = (value: unknown): PlatformAppTheme["background"] => {
	const background = readRecord(value);
	return {
		image: sanitizeImageSource(background.image),
		imageDark: sanitizeImageSource(background.imageDark),
	};
};

/**
 * Read the sign-in page's additions.
 *
 * @param value - Any value.
 * @returns The sign-in additions.
 */
const readLogin = (value: unknown): PlatformAppTheme["login"] => {
	const login = readRecord(value);
	return {
		title: readText(login.title),
		message: readHtml(login.message),
	};
};

/** Each app's name until an admin sets one. */
const PLATFORM_THEME_DEFAULT_NAMES: Record<PlatformThemeApp, string> = {
	client: "SEMOSS",
	playground: "Playground",
	collaboration: "Collaboration",
};

/** The client's feature flags until an admin changes them. */
const CLIENT_DEFAULT_FEATURE_FLAGS: ClientTheme["featureFlags"] = {
	enableDarkMode: true,
	showNameWithLogo: true,
};

/** The playground's feature flags until an admin changes them. */
const PLAYGROUND_DEFAULT_FEATURE_FLAGS: PlaygroundTheme["featureFlags"] = {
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
const COLLABORATION_DEFAULT_FEATURE_FLAGS: PlatformAppTheme["featureFlags"] = {
	enableDarkMode: true,
};

/** Each app's feature flags and their defaults. */
const PLATFORM_THEME_DEFAULT_FEATURE_FLAGS: {
	[A in PlatformThemeApp]: PlatformThemeMap[A]["featureFlags"];
} = {
	client: CLIENT_DEFAULT_FEATURE_FLAGS,
	playground: PLAYGROUND_DEFAULT_FEATURE_FLAGS,
	collaboration: COLLABORATION_DEFAULT_FEATURE_FLAGS,
};

/** Each app's HTML keys. */
const PLATFORM_THEME_HTML_KEYS: {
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
 * @param theme - The app's raw theme.
 * @param app - The app.
 * @returns The shared parts.
 */
const readBase = <A extends PlatformThemeApp>(
	theme: Record<string, unknown>,
	app: A,
) => ({
	brand: readBrand(theme.brand, PLATFORM_THEME_DEFAULT_NAMES[app]),
	background: readBackground(theme.background),
	tokens: readTokenModes(theme.tokens),
	featureFlags: readFeatureFlags(
		theme.featureFlags,
		PLATFORM_THEME_DEFAULT_FEATURE_FLAGS[app],
	) as PlatformThemeMap[A]["featureFlags"],
	html: readHtmls(
		theme.html,
		PLATFORM_THEME_HTML_KEYS[app] as readonly string[],
	) as unknown as PlatformThemeMap[A]["html"],
	login: readLogin(theme.login),
});

/**
 * Read the client's theme.
 *
 * @param value - Any value.
 * @returns The theme.
 */
const readClient = (value: unknown): ClientTheme => {
	const theme = readRecord(value);
	const base = readBase(theme, "client");
	return {
		...base,
		brand: {
			...base.brand,
			navName: readText(readRecord(theme.brand).navName),
		},
		help: { links: readHelpLinks(readRecord(theme.help).links) },
		cookies: {
			policies: readCookiePolicies(readRecord(theme.cookies).policies),
		},
	};
};

/**
 * Read the playground's connector visibility.
 *
 * The group lists are passed through unchecked: a malformed list must hide its account (see
 * `getHiddenProviders` in the playground), and dropping it here would offer it to everyone.
 *
 * @param value - Any value.
 * @returns The connectors group.
 */
const readConnectors = (value: unknown): PlaygroundTheme["connectors"] => {
	const groups = readRecord(readRecord(value).providerGroups);
	return {
		providerGroups: {
			...("MICROSOFT" in groups
				? {
						MICROSOFT: groups.MICROSOFT as string[],
					}
				: {}),
			...("GOOGLE" in groups
				? { GOOGLE: groups.GOOGLE as string[] }
				: {}),
		},
	};
};

/**
 * Read the playground's theme.
 *
 * @param value - Any value.
 * @returns The theme.
 */
const readPlayground = (value: unknown): PlaygroundTheme => {
	const theme = readRecord(value);
	const base = readBase(theme, "playground");
	const illustrations = readRecord(
		readRecord(theme.background).illustrations,
	);
	const announcement = readRecord(theme.announcement);
	return {
		...base,
		background: {
			...base.background,
			illustrations: {
				landing: sanitizeImageSource(illustrations.landing),
				landingDark: sanitizeImageSource(illustrations.landingDark),
				workspace: sanitizeImageSource(illustrations.workspace),
				workspaceDark: sanitizeImageSource(illustrations.workspaceDark),
				error: sanitizeImageSource(illustrations.error),
				errorDark: sanitizeImageSource(illustrations.errorDark),
			},
		},
		home: {
			altLandingKey: readText(readRecord(theme.home).altLandingKey),
		},
		announcement: {
			key: readText(announcement.key).trim(),
			title: readText(announcement.title),
			content: readHtml(announcement.content),
		},
		navigation: readNavigation(theme.navigation),
		chat: readChat(theme.chat),
		knowledge: {
			defaultEmbedderId: readText(
				readRecord(theme.knowledge).defaultEmbedderId,
			),
		},
		connectors: readConnectors(theme.connectors),
	};
};

/**
 * Read the collaboration app's theme.
 *
 * @param value - Any value.
 * @returns The theme.
 */
const readCollaboration = (value: unknown): CollaborationTheme => {
	const theme = readRecord(value);
	const base = readBase(theme, "collaboration");
	const accent = readText(readRecord(theme.brand).nameAccent).slice(0, 4);
	const email = readRecord(theme.email);
	const emailText = (key: string) => readText(email[key]).trim();
	const emailColor = (key: string) => sanitizeCssColor(email[key]);
	return {
		...base,
		brand: {
			...base.brand,
			nameAccent:
				accent && base.brand.name.includes(accent) ? accent : "",
		},
		email: {
			draftFolderName:
				emailText("draftFolderName") || `${base.brand.name} drafts`,
			header: emailText("header"),
			headerAccent: emailText("headerAccent"),
			preparedBy: emailText("preparedBy"),
			font: emailText("font"),
			headerBackground: emailColor("headerBackground"),
			headerText: emailColor("headerText"),
			headerMuted: emailColor("headerMuted"),
			accent: emailColor("accent"),
			text: emailColor("text"),
			muted: emailColor("muted"),
			line: emailColor("line"),
			fill: emailColor("fill"),
			link: emailColor("link"),
		},
		digitalTwinMcpAppIds: [
			...new Set(
				readTextList(theme.digitalTwinMcpAppIds)
					.map((id) => id.trim())
					.filter(Boolean),
			),
		],
	};
};

/** Each app's theme reader. */
const READERS: {
	[A in PlatformThemeApp]: (value: unknown) => PlatformThemeMap[A];
} = {
	client: readClient,
	playground: readPlayground,
	collaboration: readCollaboration,
};

/**
 * Read one app's theme on its own, as the theme editor needs.
 *
 * @param app - The app.
 * @param value - The raw theme, or anything else.
 * @returns The theme, with defaults for anything missing or unsafe.
 */
export const parsePlatformAppTheme = <A extends PlatformThemeApp>(
	app: A,
	value: unknown,
): PlatformThemeMap[A] => READERS[app](value) as PlatformThemeMap[A];

/** The version every saved theme is stamped with; the server migrates older themes to it. */
export const PLATFORM_THEME_VERSION = 3;

/** Parsed themes, so one saved theme always reads as the same object. */
const parsed = new WeakMap<object, PlatformThemeMap>();

/** Stands in for every input that is not a current-version theme, so they share one parse. */
const NO_THEME: Record<string, unknown> = {};

/**
 * Read a saved theme. Anything not stamped {@link PLATFORM_THEME_VERSION} gives the defaults. Every
 * value is checked: a colour or image that could carry anything but itself is dropped, HTML loses
 * anything that could run script, and unknown keys are left out.
 *
 * @param value - The parsed `THEME_MAP`, or anything else.
 * @returns The theme, with defaults for each app; the same object for the same input.
 */
export const parsePlatformTheme = (value: unknown): PlatformThemeMap => {
	const raw =
		isRecord(value) && value.version === PLATFORM_THEME_VERSION
			? value
			: NO_THEME;
	const cached = parsed.get(raw);
	if (cached) return cached;
	const theme: PlatformThemeMap = {
		version: PLATFORM_THEME_VERSION,
		client: readClient(raw.client),
		playground: readPlayground(raw.playground),
		collaboration: readCollaboration(raw.collaboration),
	};
	parsed.set(raw, theme);
	return theme;
};

/**
 * Whether a value is a theme in the current shape, such as JSON an admin imports.
 *
 * @param value - The parsed `THEME_MAP`, or anything else.
 * @returns True for a theme stamped with the current version.
 */
export const isPlatformTheme = (value: unknown): boolean =>
	isRecord(value) && value.version === PLATFORM_THEME_VERSION;

/** The defaults for every app: what a server without a current-version theme shows. */
export const DEFAULT_PLATFORM_THEME: PlatformThemeMap =
	parsePlatformTheme(null);
