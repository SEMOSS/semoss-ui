import type { Engine } from "../../types";

/** The apps that read a platform theme. Each has its own isolated theme, built on the same shared parts. */
export type PlatformThemeApp = "client" | "playground" | "collaboration";

/**
 * One app's theme. Every app shares these parts; each app's theme narrows them and adds its own
 * named groups beside them, so a value lives with the screen or feature that reads it. Reach a
 * part's shape by indexing, such as `PlatformAppTheme["brand"]` or `PlaygroundTheme["chat"]`.
 */
export interface PlatformAppTheme {
	/** Who the app says it is. Empty images fall back to the app's bundled assets. */
	brand: {
		/** Tab title, app shell and sign-in name. */
		name: string;
		/** Logo on light pages. */
		logo: string;
		/** Logo on dark pages; empty uses `logo`. */
		logoDark: string;
		/** Browser tab icon; empty keeps the app's own. */
		favicon: string;
	};
	/** The image behind the translucent surfaces. Empty keeps the app's built-in scene. */
	background: {
		/** Behind light pages. */
		image: string;
		/** Behind dark pages; empty uses `image`. */
		imageDark: string;
	};
	/** Overrides for `@semoss/ui/globals.css` colour tokens (names without `--`). Default none. */
	tokens: {
		light: Record<string, string>;
		dark: Record<string, string>;
	};
	/** On/off capabilities, each with the app's default when the theme leaves it out. */
	featureFlags: {
		/** Whether users may switch to dark mode. Off holds every user on light. */
		enableDarkMode: boolean;
	};
	/** Every rich-text block the app shows, named by where it shows. Admin-authored, rendered as is. */
	html: {
		/** Strip across the top of the app's home; empty shows none. */
		banner: string;
	};
	/** What the sign-in page adds around the shared sign-in form. */
	login: {
		/** Heading above the form; empty shows none. */
		title: string;
		/** HTML under the heading, such as a notice or terms; empty shows none. */
		message: string;
	};
}

/** The client's theme. */
export interface ClientTheme extends PlatformAppTheme {
	brand: PlatformAppTheme["brand"] & {
		/** Navbar name when it should differ from `name`; empty uses `name`. */
		navName: string;
	};
	featureFlags: PlatformAppTheme["featureFlags"] & {
		/** Show the brand name beside the logo in the navbar and on sign in. */
		showNameWithLogo: boolean;
	};
	html: PlatformAppTheme["html"] & {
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
	};
	/** The sidebar's help menu; no links hides it. */
	help: {
		links: {
			label: string;
			/** An http or https URL, or a path on this server. */
			url: string;
			/** Shown greyed out. */
			disabled: boolean;
		}[];
	};
	/** The privacy preference center's policies, in tab order. */
	cookies: {
		policies: {
			/** The tab's name. */
			name: string;
			/** The policy, as HTML. */
			html: string;
		}[];
	};
}

/** The playground's theme. */
export interface PlaygroundTheme extends PlatformAppTheme {
	featureFlags: PlatformAppTheme["featureFlags"] & {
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
	};
	html: PlatformAppTheme["html"] & {
		/** Under the greeting on the landing page. */
		landing: string;
		/** Shown instead of `landing` when the URL has `?<home.altLandingKey>`. */
		altLanding: string;
		footer: string;
		/** Under the name in the app shell. */
		description: string;
		/** Disclaimer in the file drag overlay; empty hides it. */
		fileDragDisclaimer: string;
	};
	background: PlatformAppTheme["background"] & {
		/** Page illustrations for light and dark pages; empty uses the bundled ones. */
		illustrations: {
			landing: string;
			landingDark: string;
			workspace: string;
			workspaceDark: string;
			error: string;
			errorDark: string;
		};
	};
	home: {
		/** The URL search key that swaps `html.landing` for `html.altLanding`. */
		altLandingKey: string;
	};
	/** A dialog shown once per key; an empty key shows none. */
	announcement: { key: string; title: string; content: string };
	/** The sidebar and tour. */
	navigation: {
		expandedByDefault: boolean;
		/** Show dates beside chat history entries. */
		chatHistoryDate: boolean;
		/** Custom sidebar entries above the built-in ones. */
		headerItems: {
			name: string;
			icon: string;
			iconDark?: string;
			path: string;
			url: string;
			embed: boolean;
			tooltip?: string;
		}[];
		/** Custom sidebar entries in the footer, the same shape as `headerItems`. */
		footerItems: PlaygroundTheme["navigation"]["headerItems"];
		/** The product tour. Built-in steps are named by their target. */
		tour?: {
			/** Master switch; defaults to true. */
			show?: boolean;
			/** Built-in step targets to remove. */
			excludedSteps?: string[];
			/** Steps added after New Chat, each aimed at a sidebar header item by its path. */
			customSteps?: {
				navItemPath: string;
				title: string;
				content: string;
				placement?: "top" | "bottom" | "left" | "right";
			}[];
			/** Steps added after Search, for footer items. */
			trailingCustomSteps?: NonNullable<
				PlaygroundTheme["navigation"]["tour"]
			>["customSteps"];
			/** Title or content replacements for built-in steps, by target. */
			stepOverrides?: Record<
				string,
				{ title?: string; content?: string }
			>;
		};
	};
	/** How the playground's chats start and run. */
	chat: {
		/**
		 * How the playground offers agent mode: `off` never, `choice` as a Chat or Agent choice
		 * (the default), `followsAgent` from the agent picker (a saved or Default Agent runs in
		 * agent mode, No Agent in chat), `agentOnly` for every chat.
		 */
		agentMode: "off" | "choice" | "followsAgent" | "agentOnly";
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
		/** Tools every new room starts with. */
		defaultTools: {
			type:
				| "PROJECT"
				| "STORAGE"
				| "DATABASE"
				| "FUNCTION"
				| "MODEL"
				| "VECTOR";
			id: string;
			name: string;
		}[];
		/** How many tools auto-execute at once; null for no limit. */
		toolAutoExecutionLimit: number | null;
		compactionStrategy: "TOOL_PRUNE" | "SUMMARY" | "AUTO";
		/** Upload types added to the room's file tool. */
		allowedFileTypes: string[];
		/** Extra URL prefixes (e.g. custom protocols) allowed in markdown links. */
		allowedUrlPrefixes: string[];
		/** Friendly messages for backend errors matched by pattern. */
		gracefulErrors: (
			| { pattern: string; errorKey: string }
			| { pattern: string; text: string }
		)[];
		/** The server adds this to every chat's system prompt; empty adds none. Read only by the server. */
		globalSystemPrompt: string;
		/** Values the server fills into `{{name}}` placeholders in system prompts. Read only by the server. */
		systemPromptVars: Record<string, string>;
		/** Whether the server keeps system messages out of the chat. Read only by the server. */
		hideSystemMessages: boolean;
		/**
		 * A tool the server runs before each chat, putting its output in the context. Without
		 * `toolboxId` the tool is looked up in `defaultTools`, in order. Read only by the server.
		 */
		preChatTool: {
			tool: string;
			toolboxId?: string;
			args?: Record<string, unknown>;
			/** The most characters of output kept; the server's default when left out. */
			maxChars?: number;
		} | null;
	};
	knowledge: {
		/** Embedding engine used when `allowEmbeddingOptions` is off. */
		defaultEmbedderId: string;
	};
	/** Who the connector accounts are offered to. */
	connectors: {
		/**
		 * The groups a user must be in, any one of them, to be offered a connector account, by
		 * account. An account left out, or given an empty list, is offered to everyone. This hides
		 * the account in the playground; it does not stop the server's sign in.
		 */
		providerGroups: Partial<Record<"MICROSOFT" | "GOOGLE", string[]>>;
	};
}

/** The collaboration app's theme. */
export interface CollaborationTheme extends PlatformAppTheme {
	brand: PlatformAppTheme["brand"] & {
		/** Up to four characters of the name drawn in the primary colour, such as the "." in "Acme.Work". Must appear in the name. */
		nameAccent: string;
	};
	/** Routine emails: their drafts folder and styling. The server reads the styling; empty keeps its neutral default. */
	email: {
		/** The Outlook folder routine drafts are saved in. Defaults to "<name> drafts". */
		draftFolderName: string;
		/** The word or name on the header band; empty uses the brand name. */
		header: string;
		/** One character of `header` drawn in `accent`. */
		headerAccent: string;
		/** The footer's opening words, such as "Prepared by Acme". */
		preparedBy: string;
		/** A CSS font stack. */
		font: string;
		/** Colours, each a CSS colour. */
		headerBackground: string;
		headerText: string;
		headerMuted: string;
		accent: string;
		text: string;
		muted: string;
		line: string;
		fill: string;
		link: string;
	};
	/**
	 * MCP app project ids the Digital Twin inherits in private chats, subject to each user's
	 * catalog access. Flat, as the server reads it to resolve the Twin's apps.
	 */
	digitalTwinMcpAppIds: string[];
}

/** Each app's theme type, by app. */
export interface PlatformAppThemes {
	client: ClientTheme;
	playground: PlaygroundTheme;
	collaboration: CollaborationTheme;
}

/** A saved platform theme (`THEME_MAP`): one isolated theme per app. */
export interface PlatformThemeMap extends PlatformAppThemes {
	/** Always `PLATFORM_THEME_VERSION`; the server migrates older themes to it. */
	version: 3;
}
