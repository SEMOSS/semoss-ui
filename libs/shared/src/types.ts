import type { Role } from "@semoss/sdk";

export interface Engine {
	engine_id: string;
	engine_name: string;
	engine_display_name?: string;
	engine_type:
		| "MODEL"
		| "STORAGE"
		| "DATABASE"
		| "FUNCTION"
		| "VECTOR"
		| "GUARDRAIL";
	engine_subtype?: string;
	engine_favorite?: number;
	engine_global?: boolean;
	engine_discoverable?: boolean;
	engine_user_permission?: number;
	engine_group_permission?: number;
	engine_date_created?: string;
	engine_created_by?: string;
	engine_date_last_edited?: string;
	engine_cost?: string;
	low_engine_name?: string;
	tag?: string;
	description?: string;
	markdown?: string;
	"data classification"?: string[];
	"data restrictions"?: string[];
	/** What a model engine is, from GetEngineMetadata; model engines only */
	capabilities?: {
		/** The provider model id the model calls */
		modelId?: string;
	};
	/** @deprecated legacy keys from MyEngines */
	app_id?: string;
	/** @deprecated legacy keys from MyEngines */
	app_name?: string;
	/** @deprecated legacy keys from MyEngines */
	app_type?:
		| "MODEL"
		| "STORAGE"
		| "DATABASE"
		| "FUNCTION"
		| "VECTOR"
		| "GUARDRAIL";
}

export interface Project {
	project_id: string;
	project_name: string;
	project_display_name?: string;
	project_type:
		| "SKILL"
		| "WORKSPACE"
		| "BLOCKS"
		| "CODE"
		| "INSIGHTS"
		| "NOTEBOOK"
		| "AUTOMATION";
	project_cost?: string;
	project_global?: string;
	/** Whether the project is a template, which anyone who can see it can clone */
	project_is_template?: boolean;
	/**
	 * Whether the project's portal has its own login page, so it is served to
	 * signed out visitors for them to sign in there
	 */
	project_has_custom_login?: boolean;
	project_created_by?: string;
	project_created_by_type?: string;
	project_date_created?: string;
	project_date_last_edited?: string;
	/** @deprecated  */
	project_has_portal?: boolean;
	/** @deprecated  */
	project_portal_name?: string;
	/** @deprecated  */
	project_portal_published_date?: string;
	project_published_user?: string;
	project_published_user_type?: string;
	project_reactors_compiled_date?: string;
	project_reactors_compiled_user?: string;
	project_reactors_compiled_user_type?: string;
	project_favorite?: number; // 1 for favorite, 0 for not favorite
	user_permission?: number;
	group_permission?: string;
	"data classification"?: string[];
	"data restrictions"?: string[];
	tag?: string | string[];
	description?: string;
	markdown?: string;
}

/** A project (an app) the user can see, as the backend lists it. */
export interface App {
	/** The project's id. */
	project_id: string;
	/** The project's name. */
	project_name: string;
	/** The name to show, when it differs from `project_name`. */
	project_display_name?: string;
	/** The project's description. */
	description?: string;
	/** When the project was created. */
	project_date_created?: string;
	/** The project's type. */
	project_type?: string;
	/** The user's own grant; null when only a group grants access. */
	user_permission?: number;
	/**
	 * The effective permission: the better of the user's own grant and their
	 * groups' grant. Null for a global project the user holds no grant on, and
	 * for discoverable projects the user cannot access yet.
	 */
	permission?: number | null;
	/** Whether everyone on the server can use the project. */
	project_global?: boolean;
	/** When the project was last edited. */
	project_date_last_edited?: string;
}

/**
 * Theme object returned from the backend
 */
export interface ThemeMap {
	playground: {
		/** Name of the app */
		name: string;

		banner: string;

		/** Background color of the banner. Defaults to the primary theme color. */
		bannerBackgroundColor?: string;

		/** Text color of the banner. Defaults to the primary foreground theme color. */
		bannerTextColor?: string;

		/** Description of the app */
		description: string;

		/**
		 * Optional disclaimer shown in the file drag overlay.
		 * When omitted, the description is hidden entirely.
		 */
		fileDragDisclaimer?: string;

		/** Styles of the app */
		variables: {
			backgroundColor: string;
			primaryColor: string;
			secondaryColor: string;
		};

		/** Images throughout app */
		images: {
			app: string;
			logo: string;
			appDark?: string;
			logoDark?: string;
			login: string;
			landing: string;
			tabIcon: string;
			workspace: string;
			loginDark: string;
			landingDark: string;
			workspaceDark: string;
			error: string;
			errorDark: string;
		};

		/**
		 * Custom CSS to override default styles
		 */
		overrides: {
			"main-layout": React.CSSProperties;
		};

		/**
		 * HTML content tos how in the footer
		 */
		footer: string;

		/**
		 * HTML Content to show on the landing page
		 */
		landing: string;

		/**
		 * Alternate HTML content to show on the landing page
		 */
		altLanding?: string;

		/**
		 * URL search param key that triggers altLanding (e.g. "appt" matches ?appt in the URL)
		 */
		altLandingKey?: string;

		/**
		 * Content to show in the sidebar
		 */
		sidebar: {
			expandedByDefault: boolean;
			chatHistoryDate: boolean;
			headerItems: {
				name: string;
				icon: string;
				iconDark?: string;
				path: string;
				url: string;
				embed: boolean;
				tooltip?: string;
			}[];
			footerItems: {
				name: string;
				icon: string;
				iconDark?: string;
				path: string;
				url: string;
				embed: boolean;
				tooltip?: string;
			}[];
		};

		/**
		 * Content to show in the dialog
		 */
		dialog?: {
			key: string;
			title: string;
			content: string;
		};

		/**
		 * The default settings for new rooms
		 */
		defaultRoomSettings?: {
			model?: Engine;
			/** Default temperature for new rooms (0–1). Only used when enableTemperature is true. */
			temperature?: number;
			/**
			 * The mode a new chat starts in when neither the session nor the user
			 * names one. Only used where agent mode is offered.
			 */
			mode?: "chat" | "agent";
			/**
			 * The saved agent a new chat in agent mode starts with when neither
			 * the session nor the user names one.
			 */
			agentId?: string;
		};

		/**
		 * The number of tools that should be auto-executed at once
		 */
		toolAutoExecutionLimit?: number | null;

		defaultCompactionStrategy?: "TOOL_PRUNE" | "SUMMARY" | "AUTO";

		/**
		 * The uploaded files that should be added to the file tool in the room
		 */
		allowedFileTypes?: string[];

		/**
		 * Additional URL prefixes (e.g. custom protocols) allowed in markdown link rendering.
		 * Defaults to ["docubridge://"].
		 */
		allowedUrlPrefixes?: string[];

		/**
		 * Default embedding engine UUID to use when allowEmbeddingOptions is false.
		 */
		defaultEmbedderId?: string;

		/**
		 * Default tools to show in the room
		 */
		defaultTools: {
			/** Type of the mcp */
			type:
				| "PROJECT"
				| "STORAGE"
				| "DATABASE"
				| "FUNCTION"
				| "MODEL"
				| "VECTOR";

			/** Id of the mcp */
			id: string;

			/** Name of the mcp */
			name: string;
		}[];

		/**
		 * Optional tour customization. When present, custom steps are appended
		 * to the built-in tour steps. Each step targets a sidebar headerItem by
		 * its `path` value — the nav element must be visible for the spotlight to
		 * work. Steps are omitted entirely when this field is absent.
		 */
		tour?: {
			/**
			 * Master switch for the tour. Set to false to disable the tour
			 * entirely — it will never auto-launch and cannot be triggered
			 * manually. Defaults to true when omitted.
			 */
			show?: boolean;
			/**
			 * Built-in step targets to remove from the tour.
			 * Use the `target` string of the step you want to hide:
			 *   "welcome"          — the opening welcome card (no spotlight)
			 *   "tour-input"       — the chat input step
			 *   "tour-input-menu"  — the attach & configure step
			 *   "tour-new-chat"    — the new chat sidebar button
			 * Steps not listed here are shown as normal.
			 */
			excludedSteps?: string[];
			customSteps?: {
				/**
				 * Must match the `path` of a sidebar.headerItems entry.
				 * The nav element is targeted via data-tour="nav-{navItemPath}".
				 */
				navItemPath: string;
				/** Heading shown in the tour card */
				title: string;
				/** Body text shown in the tour card */
				content: string;
				/** Card placement relative to the highlighted element */
				placement?: "top" | "bottom" | "left" | "right";
			}[];
			/**
			 * Same shape as customSteps but inserted AFTER the Search
			 * step instead of after New Chat. Use this for footer-area items
			 * (e.g. Support, Bug Report).
			 */
			trailingCustomSteps?: {
				navItemPath: string;
				title: string;
				content: string;
				placement?: "top" | "bottom" | "left" | "right";
			}[];
			/**
			 * Override the title and/or content of any built-in step.
			 * Keys are the step's `target` string (or "welcome" for the
			 * opening card). Only the fields you provide are replaced.
			 *
			 * Example:
			 *   "stepOverrides": {
			 *     "welcome":        { "title": "Hi there!", "content": "..." },
			 *     "tour-new-chat":  { "content": "Start a fresh conversation." }
			 *   }
			 */
			stepOverrides?: Record<
				string,
				{ title?: string; content?: string }
			>;
		};

		/**
		 * Graceful error messages to show in the UI
		 */
		gracefulErrors: (
			| {
					pattern: string;
					errorKey: string;
			  }
			| {
					pattern: string;
					text: string;
			  }
		)[];

		/**
		 * Feature flags to enable/disable features in the UI. The keys are the names of the features, and the values are booleans indicating whether the feature is enabled or disabled.
		 */
		featureFlags?: {
			enableModelSelect?: boolean;
			/** Whether to show the Agents link in the sidebar navigation. Agents stay available everywhere else, such as the agent picker in a new chat. */
			enableAgent?: boolean;
			enableSuggestions?: boolean;
			/** Whether to enable the server-side agent harness mode (RunAgent) in the chat input. */
			enableAgentHarness?: boolean;
			/** Whether the agent picker decides a new chat's mode: a saved agent or Default Agent runs in agent mode, No Agent in chat mode. Users get no Chat and Agent choice. Defaults to false. */
			modeFollowsAgent?: boolean;
			/** Whether every new chat runs in agent mode, with Default Agent unless a saved agent is picked or set as a default. Chat mode is never offered: no Chat and Agent choice and no No Agent. Includes modeFollowsAgent without No Agent: the agent picker still decides, and every choice it offers runs in agent mode. Turns on agent mode itself. Chats already created keep their mode. Defaults to false. */
			agentModeOnly?: boolean;
			enableRewrite?: boolean;
			enableDarkMode?: boolean;
			enablePromptOptimizer?: boolean;
			/** Whether to hide tools when the app is rendered inside an iframe. */
			hideToolsInIframe?: boolean;
			/** Whether to hide the room history in the sidebar, so users cannot browse past conversations. */
			hideChatHistory?: boolean;
			/** Whether to run MakeEngineMCP after creating a new knowledge source. Defaults to true. */
			enableKnowledgeMCP?: boolean;
			/** Whether to show the embedding model selector in the new knowledge form. Defaults to true. */
			allowEmbeddingOptions?: boolean;
			/** Whether to show the Activity Log (audit logs) option in the room menu. Defaults to true. */
			showActivityLog?: boolean;
			/** Whether to show external links to the SEMOSS platform. Defaults to true. */
			showPlatformLinks?: boolean;
			/** Whether to show a text input for feedback comments when rating a response. Defaults to true. */
			enableFeedbackText?: boolean;
			/** Whether to show an export button on tables rendered in chat responses. Defaults to false. */
			enableTableExport?: boolean;
			/** Whether to show the temperature slider in room settings. Defaults to false. */
			enableTemperature?: boolean;
			/** Whether to show items tagged SYSTEM in the MCP selector skills list (MyProjects). Defaults to true. */
			showSystemSkills?: boolean;
			/** Whether to show items tagged SYSTEM in the MCP selector tools list (MyEngines for TOOLBOX). Defaults to true. */
			showSystemTools?: boolean;
		};
	};
}

export interface MCP {
	/**
	 * Type of the mcp. Every value but ROOM is an engine or project catalog type.
	 * ROOM is the room's own toolbox, which has no catalog entry behind it.
	 */
	type:
		| "PROJECT"
		| "STORAGE"
		| "DATABASE"
		| "FUNCTION"
		| "MODEL"
		| "VECTOR"
		| "GUARDRAIL"
		| "ROOM";
	/** Id of the mcp */
	id: string;
	/** Name of the mcp */
	name: string;
	/** Engine subtype (e.g. POSTGRES, OPEN_AI) */
	subtype?: string;
	/** Description of the mcp */
	description?: string;
	/** Tags of the mcp */
	tags: string[];
	permission: "READ_ONLY" | "EDIT" | "OWNER";
}

export type MCPConfig = Pick<MCP, "type" | "id" | "name"> & {
	/** Flag to indicate if this MCP comes from a workspace */
	fromWorkspace?: boolean;
	/**
	 * Set by the backend on the room's own toolbox, which is derived from the tool
	 * definitions in the room folder rather than stored in room options. Not
	 * persisted.
	 */
	fromRoom?: boolean;
};

export interface Skill {
	/** Id of the skill (project id) */
	id: string;
	/** Display name of the skill */
	name: string;
	/** Type discriminator — always SKILL */
	type: "SKILL";
	/** URL-friendly identifier */
	slug: string;
}

/**
 * The shape carried in form state and selectors. Mirrors MCPConfig — the
 * name travels with the value so selectors can render chips without a
 * separate lookup. Reduced to IDs only at the EditWorkspace/AddWorkspace
 * pixel boundary.
 */
export type SkillConfig = Pick<Skill, "id" | "name">;

/**
 * The specific type of any catalog item: every engine type and every project
 * type. Catalog dependencies store both their owner and their target with this
 * type, never a generic ENGINE or PROJECT.
 */
export type CatalogType = Engine["engine_type"] | Project["project_type"];

/**
 * Why an owner depends on a target. The backend records every role but
 * `MANUAL` itself, from the owner's configuration, when the owner is saved;
 * `MANUAL` rows are the ones a user added.
 */
export type CatalogDependencyRole =
	| "AGENT_MODEL"
	| "SUBAGENT"
	| "SKILL"
	| "TOOLBOX"
	| "KNOWLEDGE"
	| "GUARDRAIL"
	| "JUDGE_MODEL"
	| "TOPIC_VECTOR"
	| "EMBEDDER"
	| "FUNCTION_STORAGE"
	| "KEYWORD_ENGINE"
	| "DOCUMENT_PROCESSOR"
	| "PROXY_TARGET"
	| "IMAGE_MODEL"
	| "ROUTE_MODEL"
	| "ROUTER_CLASSIFIER"
	| "ROUTER_EMBEDDINGS"
	| "ROUTER_FALLBACK"
	| "AUTOMATION_NODE"
	| "BLOCK_ENGINE"
	| "CODE_REFERENCE"
	| "MANUAL";

/**
 * One catalog item another engine or project depends on, as
 * `GetCatalogDependencies` returns it in `dependencies`: one node per item,
 * however many links lead to it. The links are in `links`
 * (`CatalogDependencyLink`).
 */
export interface CatalogDependency {
	/** The dependency's id */
	catalog_id: string;
	/** The dependency's specific type, such as MODEL or SKILL */
	catalog_type: CatalogType;
	/**
	 * The dependency's name. Left out when the dependency is private to the
	 * user (`is_private`): they have no access to it and it is neither public
	 * nor discoverable.
	 */
	catalog_name?: string;
	/** The engine's subtype, such as OPEN_AI; projects have none */
	catalog_subtype?: string;
	catalog_date_created?: string;
	catalog_discoverable?: boolean;
	catalog_global?: boolean;
	/** The user's permission level on the dependency, if any */
	permission?: number;
	/** The user's role on the dependency, if any */
	permission_name?: Role;
	/** The permission level the user has requested, if any */
	access_permission?: number;
	/** The dependency's own catalog description */
	description?: string;
	/** Comma separated tags */
	tags?: string;
	/** Whether the user can view every dependency of this dependency */
	can_view_dependencies?: boolean;
	/** Ids of the dependency's own dependencies */
	dependencies?: string[];
	/**
	 * Whether the dependency is private to the user. The backend then sends
	 * only its id and type; show it as "Private <Type>". Absent from older
	 * backends.
	 */
	is_private?: boolean;
}

/**
 * One link from an owner to a dependency, as `GetCatalogDependencies` returns
 * it in `links`: one per role, so a target the owner depends on in two roles
 * has two links and one node.
 */
export interface CatalogDependencyLink {
	/** The id of the engine or project that depends on the target */
	parent_id: string;
	/** The target's id, the `catalog_id` of its node */
	catalog_id: string;
	/**
	 * Whether the backend recorded the link from the owner's configuration.
	 * Automatic links are read-only; only manual ones are saved by an edit.
	 */
	is_automatic: boolean;
	/** Why the owner depends on the target; always `MANUAL` for manual links */
	role: CatalogDependencyRole;
	/** The link's name, unique per owner; manual links only */
	dependency_name: string | null;
	/**
	 * What the link is for: written by the backend for automatic links, typed
	 * by the user for manual ones
	 */
	dependency_description: string | null;
}

/**
 * One of an owner's direct links joined with its target's node: a row of the
 * owner's dependencies. One target in two roles is two rows.
 */
export type CatalogDependencyRow = CatalogDependency &
	Omit<CatalogDependencyLink, "parent_id">;

export interface Prompt {
	id: string;
	createdBy: string;
	dateCreated: string;
	version: number;
	intent: string;
	title: string;
	context: string;
	tags: string[];
	global: boolean;
}

/** An agent, which the backend calls a workspace. Field names are the backend's. */
export interface Workspace {
	/** The agent's id. */
	workspace_id: string;
	/** The agent's name. */
	name: string;
	/** Catalog display name for user-facing labels, when available. */
	display_name?: string;
	/** When the agent was created, as an ISO string. */
	date_created: string;
	/** The agent's description. */
	description: string;
	/** The agent's system prompt. */
	system_prompt: string;
	/** The toolboxes the agent brings. */
	mcp: MCPConfig[];
	/** The skills the agent brings. */
	skills: SkillConfig[];
	/** The agent's suggested prompts. */
	prompts: string[];

	/** Agent settings saved on the workspace by the agent editor. */
	config_json?: {
		/**
		 * The agent's default model. Absent or empty means the agent has no
		 * opinion and the room's own model is used.
		 */
		model_id?: string;
		/**
		 * The agent's scripted opening message. Shown only when
		 * `greeting_enabled` is true; never sent to the model as context.
		 */
		greeting?: string;
		/** Whether `greeting` is shown. Toggling this off keeps the authored text. */
		greeting_enabled?: boolean;
	};
}
