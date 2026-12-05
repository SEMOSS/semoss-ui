/** An engine the user can see, as MyEngines returns it. Field names are the backend's. */
export interface Engine {
	/** The engine's id. */
	engine_id: string;
	/** The engine's name. */
	engine_name: string;
	/** The name to show, when it differs from `engine_name`. */
	engine_display_name?: string;
	/** What kind of engine it is; the chat's models are `MODEL`. */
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
	engine_cost?: string;
	low_engine_name?: string;
	description?: string;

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

/**
 * How a room sends its messages.
 * - "chat": standard streaming chat (AskPlayground)
 * - "agent": server-side agent harness (RunAgent)
 */
export type ChatMode = "agent" | "chat";
