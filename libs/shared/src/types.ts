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
	/** What a model engine is, from GetEngineMetadata or MyEngines; model engines only */
	capabilities?: {
		/** The provider model id the model calls */
		modelId?: string;
		/** What the model does, such as TEXT_GENERATION or RERANKING; empty when not set */
		capability?: string;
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
	/** Whether viewers with access can use the project as a template. */
	project_is_template?: boolean;
	/**
	 * Whether the project's portal has its own login page, so it is served to
	 * signed out visitors for them to sign in there
	 */
	project_has_custom_login?: boolean;
	/** "true" when the project is an external agent; left out otherwise. */
	external_agent?: string;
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

export interface App {
	project_id: string;
	project_name: string;
	project_display_name?: string;
	description?: string;
	user_permission?: number;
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
