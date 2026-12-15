import type { Engine } from "../../types";

/** The apps that read a platform theme. Each has its own isolated section of the same shape. */
export type PlatformThemeApp = "client" | "playground" | "collaboration";

/** A light/dark value pair. */
export interface PlatformThemeModes<T> {
	light: T;
	dark: T;
}

/** Who the app says it is. Empty images fall back to the app's bundled assets. */
export interface PlatformThemeBrand {
	/** Tab title, app shell and sign-in name. */
	name: string;
	/** Logo on light pages. */
	logo: string;
	/** Logo on dark pages; empty uses `logo`. */
	logoDark: string;
	/** Browser tab icon; empty keeps the app's own. */
	favicon: string;
}

/** The image behind the translucent surfaces. Empty keeps the app's built-in scene. */
export interface PlatformThemeBackground {
	/** Behind light pages. */
	image: string;
	/** Behind dark pages; empty uses `image`. */
	imageDark: string;
}

/** What the sign-in page adds around the shared sign-in form. */
export interface PlatformThemeLogin {
	/** Heading above the form; empty shows none. */
	title: string;
	/** HTML under the heading, such as a notice or terms; empty shows none. */
	message: string;
}

/** The feature flags every app reads. */
export interface PlatformThemeBaseFeatureFlags {
	/** Whether users may switch to dark mode. Off holds every user on light. */
	enableDarkMode: boolean;
}

/** The HTML every app can show. Admin-authored, rendered as is. */
export interface PlatformThemeBaseHtml {
	/** Strip across the top of the app's home; empty shows none. */
	banner: string;
}

/**
 * One app's theme. Every app shares these parts; each app adds its own named groups beside them,
 * so a value lives with the screen or feature that reads it.
 */
export interface PlatformAppTheme<
	FeatureFlags extends
		PlatformThemeBaseFeatureFlags = PlatformThemeBaseFeatureFlags,
	Html extends PlatformThemeBaseHtml = PlatformThemeBaseHtml,
	Brand extends PlatformThemeBrand = PlatformThemeBrand,
	Background extends PlatformThemeBackground = PlatformThemeBackground,
> {
	brand: Brand;
	background: Background;
	/** Overrides for `@semoss/ui/globals.css` colour tokens (names without `--`). Default none. */
	tokens: PlatformThemeModes<Record<string, string>>;
	/** On/off capabilities, each with the app's default when the theme leaves it out. */
	featureFlags: FeatureFlags;
	/** Every rich-text block the app shows, named by where it shows. */
	html: Html;
	login: PlatformThemeLogin;
}

/** The client's brand. */
export interface ClientThemeBrand extends PlatformThemeBrand {
	/** Navbar name when it should differ from `name`; empty uses `name`. */
	navName: string;
}

/** The client's feature flags. */
export interface ClientThemeFeatureFlags extends PlatformThemeBaseFeatureFlags {
	/** Show the brand name beside the logo in the navbar and on sign in. */
	showNameWithLogo: boolean;
}

/** The client's HTML. */
export interface ClientThemeHtml extends PlatformThemeBaseHtml {
	/** Cookie consent banner. */
	cookieBanner: string;
	/** Heading of the cookie preferences dialog. */
	cookieModalHeader: string;
	/** Body of the cookie preferences dialog. */
	cookieModalBody: string;
	/** The cookie notice page. */
	cookieNoticePage: string;
	/** The privacy notice page. */
	privacyNoticePage: string;
	/** Heading of the terms dialog. */
	termsHeader: string;
	/** Body of the terms dialog; empty skips the dialog. */
	terms: string;
}

/** A link in the client's help menu. */
export interface ClientThemeHelpLink {
	label: string;
	/** An https URL or a path on this server. */
	url: string;
	/** Shown greyed out. */
	disabled: boolean;
}

/** A cookie policy in the client's privacy preference center. */
export interface ClientThemeCookiePolicy {
	/** The tab's name. */
	name: string;
	/** The policy, as HTML. */
	html: string;
}

/** The client's theme. */
export interface ClientTheme
	extends PlatformAppTheme<
		ClientThemeFeatureFlags,
		ClientThemeHtml,
		ClientThemeBrand
	> {
	/** The sidebar's help menu; no links hides it. */
	help: { links: ClientThemeHelpLink[] };
	/** The privacy preference center's policies, in tab order. */
	cookies: { policies: ClientThemeCookiePolicy[] };
}

/** The playground's feature flags. */
export interface PlaygroundThemeFeatureFlags
	extends PlatformThemeBaseFeatureFlags {
	enableModelSelect: boolean;
	/** Whether to show the Agents link in the sidebar. Agents stay available everywhere else. */
	enableAgent: boolean;
	enableSuggestions: boolean;
	enableRewrite: boolean;
	enablePromptOptimizer: boolean;
	/** Whether to hide tools when the app is rendered inside an iframe. */
	hideToolsInIframe: boolean;
	/** Whether to hide the chat-history list (sidebar and the All Chats page). */
	hideChatHistory: boolean;
	/** Whether to run MakeEngineMCP after creating a new knowledge source. */
	enableKnowledgeMCP: boolean;
	/** Whether to show the embedding model selector in the new knowledge form. */
	allowEmbeddingOptions: boolean;
	/** Whether to show the Activity Log option in the room menu. */
	showActivityLog: boolean;
	/** Whether to show external links to the SEMOSS platform. */
	showPlatformLinks: boolean;
	/** Whether to show a text input for feedback comments when rating a response. */
	enableFeedbackText: boolean;
	/** Whether to show an export button on tables rendered in chat responses. */
	enableTableExport: boolean;
	/** Whether to show the temperature slider in room settings. */
	enableTemperature: boolean;
	/** Whether to show items tagged SYSTEM in the MCP selector skills list. */
	showSystemSkills: boolean;
	/** Whether to show items tagged SYSTEM in the MCP selector tools list. */
	showSystemTools: boolean;
}

/** The playground's HTML. */
export interface PlaygroundThemeHtml extends PlatformThemeBaseHtml {
	/** Under the greeting on the landing page. */
	landing: string;
	/** Shown instead of `landing` when the URL has `?<home.altLandingKey>`. */
	altLanding: string;
	footer: string;
	/** Under the name in the app shell. */
	description: string;
	/** Disclaimer in the file drag overlay; empty hides it. */
	fileDragDisclaimer: string;
}

/** The playground's background, with its page illustrations. */
export interface PlaygroundThemeBackground extends PlatformThemeBackground {
	/** Page illustrations for light and dark pages; empty uses the bundled ones. */
	illustrations: {
		landing: string;
		landingDark: string;
		workspace: string;
		workspaceDark: string;
		error: string;
		errorDark: string;
	};
}

/** A custom entry in the playground's sidebar. */
export interface PlaygroundSidebarItem {
	name: string;
	icon: string;
	iconDark?: string;
	path: string;
	url: string;
	embed: boolean;
	tooltip?: string;
}

/** A custom step in the playground's tour, aimed at a sidebar header item by its path. */
export interface PlaygroundTourStep {
	navItemPath: string;
	title: string;
	content: string;
	placement?: "top" | "bottom" | "left" | "right";
}

/** A tool every new playground room starts with. */
export interface PlaygroundDefaultTool {
	type: "PROJECT" | "STORAGE" | "DATABASE" | "FUNCTION" | "MODEL" | "VECTOR";
	id: string;
	name: string;
}

/** A friendly message for backend errors matched by pattern. */
export type PlaygroundGracefulError =
	| { pattern: string; errorKey: string }
	| { pattern: string; text: string };

/**
 * How the playground offers agent mode: `off` never, `choice` as a Chat or Agent choice,
 * `followsAgent` from the agent picker (a saved or Default Agent runs in agent mode, No Agent in
 * chat), `agentOnly` for every chat.
 */
export type PlaygroundAgentMode =
	| "off"
	| "choice"
	| "followsAgent"
	| "agentOnly";

/** The playground's sidebar and tour. */
export interface PlaygroundThemeNavigation {
	expandedByDefault: boolean;
	/** Show dates beside chat history entries. */
	chatHistoryDate: boolean;
	headerItems: PlaygroundSidebarItem[];
	footerItems: PlaygroundSidebarItem[];
	/** The product tour. Built-in steps are named by their target. */
	tour?: {
		/** Master switch; defaults to true. */
		show?: boolean;
		/** Built-in step targets to remove. */
		excludedSteps?: string[];
		/** Steps added after New Chat. */
		customSteps?: PlaygroundTourStep[];
		/** Steps added after Search, for footer items. */
		trailingCustomSteps?: PlaygroundTourStep[];
		/** Title or content replacements for built-in steps, by target. */
		stepOverrides?: Record<string, { title?: string; content?: string }>;
	};
}

/** How the playground's chats start and run. */
export interface PlaygroundThemeChat {
	agentMode: PlaygroundAgentMode;
	/** The defaults for new chats. */
	defaults: {
		model?: Engine;
		/** Default temperature (0–1). Only used when `enableTemperature` is on. */
		temperature?: number;
		/** The mode a new chat starts in when neither the session nor the user names one. */
		mode?: "chat" | "agent";
		/** The saved agent a new chat in agent mode starts with when nothing else names one. */
		agentId?: string;
	};
	defaultTools: PlaygroundDefaultTool[];
	/** How many tools auto-execute at once; null for no limit. */
	toolAutoExecutionLimit: number | null;
	compactionStrategy: "TOOL_PRUNE" | "SUMMARY" | "AUTO";
	/** Upload types added to the room's file tool. */
	allowedFileTypes: string[];
	/** Extra URL prefixes (e.g. custom protocols) allowed in markdown links. */
	allowedUrlPrefixes: string[];
	gracefulErrors: PlaygroundGracefulError[];
}

/** The playground's theme. */
export interface PlaygroundTheme
	extends PlatformAppTheme<
		PlaygroundThemeFeatureFlags,
		PlaygroundThemeHtml,
		PlatformThemeBrand,
		PlaygroundThemeBackground
	> {
	home: {
		/** The URL search key that swaps `html.landing` for `html.altLanding`. */
		altLandingKey: string;
	};
	/** A dialog shown once per key; an empty key shows none. */
	announcement: { key: string; title: string; content: string };
	navigation: PlaygroundThemeNavigation;
	chat: PlaygroundThemeChat;
	knowledge: {
		/** Embedding engine used when `allowEmbeddingOptions` is off. */
		defaultEmbedderId: string;
	};
}

/** The collaboration app's brand. */
export interface CollaborationThemeBrand extends PlatformThemeBrand {
	/** One character of the name drawn in the primary colour, such as the "." in "Acme.Work". */
	nameAccent: string;
}

/** The collaboration app's theme. */
export interface CollaborationTheme
	extends PlatformAppTheme<
		PlatformThemeBaseFeatureFlags,
		PlatformThemeBaseHtml,
		CollaborationThemeBrand
	> {
	email: {
		/** The Outlook folder routine drafts are saved in. Defaults to "<name> drafts". */
		draftFolderName: string;
	};
}

/** Each app's theme type, by app. */
export interface PlatformThemeSections {
	client: ClientTheme;
	playground: PlaygroundTheme;
	collaboration: CollaborationTheme;
}

/** A saved platform theme (`THEME_MAP`): one isolated section per app. */
export interface PlatformThemeMap extends PlatformThemeSections {
	version: 2;
}
