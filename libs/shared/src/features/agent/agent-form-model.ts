import type { MCPConfig } from "../../types";
import {
	type AgentDefaultTool,
	type AgentFormValues,
	type AgentHook,
	type AgentWorkspace,
	PIXEL_HOOK_KIND,
} from "./agent.types";

/**
 * Maps `GetWorkspace`'s response shape to `AgentForm`'s flat field values.
 * MCP names are resolved to their display names here so every chip, row and
 * picker downstream matches the catalog (which already renders display names).
 */
export function toAgentFormValues(response: AgentWorkspace): AgentFormValues {
	const allMcps: MCPConfig[] = (response.mcp ?? []).map(
		({ display_name, ...m }) => ({ ...m, name: display_name || m.name }),
	);
	return {
		name: response.name ?? "",
		description: response.description ?? "",
		instructions: response.system_prompt ?? "",
		modelId: response.config_json?.model_id ?? "",
		useDefaultAgentTools:
			response.config_json?.use_default_agent_tools ?? true,
		greeting: response.config_json?.greeting ?? "",
		greetingEnabled: response.config_json?.greeting_enabled ?? false,
		disabledDefaultTools:
			response.config_json?.tool_policy?.default_tools?.disabled ?? [],
		maxTurns: response.config_json?.budgets?.max_turns?.toString() ?? "",
		maxReflections:
			response.config_json?.budgets?.max_reflections?.toString() ?? "",
		maxSeconds:
			response.config_json?.budgets?.max_seconds?.toString() ?? "",
		maxSubagentDepth:
			response.config_json?.spawn_policy?.max_subagent_depth?.toString() ??
			"",
		maxSubagentsPerRun:
			response.config_json?.spawn_policy?.max_subagents_per_run?.toString() ??
			"",
		maxSpawnsPerTurn:
			response.config_json?.spawn_policy?.max_spawns_per_turn?.toString() ??
			"",
		knowledge: allMcps.filter((m) => m.type === "VECTOR"),
		toolboxes: allMcps.filter((m) => m.type !== "VECTOR"),
		skills: response.skills ?? [],
		prompts: (response.prompts ?? []).map((p) => p.id),
		subagents: (response.config_json?.subagents ?? []).map((s) => ({
			workspaceId: s.workspaceId,
		})),
		hooks: response.config_json?.hooks ?? [],
	};
}

/** Prompt id to title, for rendering prompts the form only tracks by id. */
export function toAgentPromptTitles(
	response: AgentWorkspace,
): Record<string, string> {
	const titles: Record<string, string> = {};
	for (const p of response.prompts ?? []) {
		if (p.name) titles[p.id] = p.name;
	}
	return titles;
}

/** Names a limit by its form field and `EditWorkspace` argument. */
export type AgentLimitName =
	| "maxTurns"
	| "maxReflections"
	| "maxSeconds"
	| "maxSubagentDepth"
	| "maxSubagentsPerRun"
	| "maxSpawnsPerTurn";

/** The unit a limit counts in; picks its translated label. */
export type AgentLimitUnit =
	| "turns"
	| "rounds"
	| "seconds"
	| "levels"
	| "subagents";

/**
 * One execution limit. Labels and descriptions live in the `agent` i18n
 * namespace under `limits.<name>`.
 */
export type AgentLimitConfig = {
	name: AgentLimitName;
	unit: AgentLimitUnit;
	/** Smallest accepted value. Mirrors EditWorkspaceReactor's per-field minimum. */
	min: number;
	/** Runtime default used when the field is blank. */
	defaultValue: string;
};

/**
 * Run budgets are ceilings: the runtime uses the lower of what a run
 * requests and the value set here.
 */
export const AGENT_RUN_BUDGET_LIMITS: AgentLimitConfig[] = [
	{ name: "maxTurns", unit: "turns", min: 1, defaultValue: "30" },
	{ name: "maxReflections", unit: "rounds", min: 0, defaultValue: "0" },
	{ name: "maxSeconds", unit: "seconds", min: 0, defaultValue: "0" },
];

/** Subagent delegation limits: how deep, how many per run, and how many per turn. */
export const AGENT_DELEGATION_LIMITS: AgentLimitConfig[] = [
	{ name: "maxSubagentDepth", unit: "levels", min: 0, defaultValue: "1" },
	{
		name: "maxSubagentsPerRun",
		unit: "subagents",
		min: 0,
		defaultValue: "10",
	},
	{ name: "maxSpawnsPerTurn", unit: "subagents", min: 0, defaultValue: "5" },
];

/** Reads each limit from `GetWorkspace`'s config as a string; blank means unset. */
export const getAgentLimitValues = (
	workspace: AgentWorkspace,
): Record<AgentLimitName, string> => {
	const budgets = workspace.config_json?.budgets;
	const spawn = workspace.config_json?.spawn_policy;
	return {
		maxTurns: budgets?.max_turns?.toString() ?? "",
		maxReflections: budgets?.max_reflections?.toString() ?? "",
		maxSeconds: budgets?.max_seconds?.toString() ?? "",
		maxSubagentDepth: spawn?.max_subagent_depth?.toString() ?? "",
		maxSubagentsPerRun: spawn?.max_subagents_per_run?.toString() ?? "",
		maxSpawnsPerTurn: spawn?.max_spawns_per_turn?.toString() ?? "",
	};
};

// Pixel builders
const buildSubagentsPayload = (subagents: AgentFormValues["subagents"]) =>
	subagents
		.filter((s) => s.workspaceId)
		.map((s) => ({
			workspaceId: s.workspaceId,
		}));

// Drops a `pixel`-kind hook that has no pixel expression yet (just added, not
// started) - matches the subagents policy of only dropping rows nobody has
// touched. The no-param kinds (git_commit/log_tools/ppt_to_pdf) are always
// complete as soon as their kind is picked.
const buildHooksPayload = (hooks: AgentFormValues["hooks"]) =>
	hooks
		.filter((h) => h.kind !== PIXEL_HOOK_KIND || h.pixel)
		.map((h) =>
			h.kind === PIXEL_HOOK_KIND
				? {
						kind: h.kind,
						pixel: h.pixel,
						...(h.events?.length ? { events: h.events } : {}),
					}
				: { kind: h.kind },
		);

/**
 * Builds the EditWorkspace pixel call that mirrors the full agent form state.
 * Shared by the edit page's save and the create page's post-create follow-up
 * (AddWorkspace doesn't accept model/execution-limit/subagent/hook fields), so
 * both save paths stay in sync with whatever EditWorkspace's reactor accepts.
 */
export const buildEditWorkspacePixel = (
	workspaceId: string,
	data: AgentFormValues,
): string => {
	const mcp = [...data.knowledge, ...data.toolboxes];
	const skills = data.skills.map((s) => s.id);
	const subagents = buildSubagentsPayload(data.subagents);
	const hooks = buildHooksPayload(data.hooks);

	return `EditWorkspace(workspaceId=["${workspaceId}"], name=${JSON.stringify(data.name)}, description=${JSON.stringify(data.description)}, systemPrompt=${JSON.stringify(data.instructions)}, mcp=${JSON.stringify(mcp)}, skills=${JSON.stringify(skills)}, prompts=${JSON.stringify(data.prompts)}, modelId=${JSON.stringify(data.modelId)}, useDefaultAgentTools=${JSON.stringify(data.useDefaultAgentTools)}, disabledDefaultTools=${JSON.stringify(data.disabledDefaultTools)}, maxTurns=${JSON.stringify(data.maxTurns)}, maxReflections=${JSON.stringify(data.maxReflections)}, maxSeconds=${JSON.stringify(data.maxSeconds)}, maxSubagentDepth=${JSON.stringify(data.maxSubagentDepth)}, maxSubagentsPerRun=${JSON.stringify(data.maxSubagentsPerRun)}, maxSpawnsPerTurn=${JSON.stringify(data.maxSpawnsPerTurn)}, subagents=${JSON.stringify(subagents)}, hooks=${JSON.stringify(hooks)}, greeting=${JSON.stringify(data.greeting)}, greetingEnabled=${JSON.stringify(data.greetingEnabled)});`;
};

/**
 * Builds the AddWorkspace pixel for a new agent. AddWorkspace only accepts
 * the basics; follow it with `buildEditWorkspacePixel` when
 * `agentNeedsFollowUpEdit` is true.
 */
export const buildAddWorkspacePixel = (data: AgentFormValues): string => {
	const mcp = [...data.knowledge, ...data.toolboxes];
	const skills = data.skills.map((s) => s.id);
	return `AddWorkspace(name=${JSON.stringify(data.name)}, description=${JSON.stringify(data.description)}, systemPrompt=${JSON.stringify(data.instructions)}, mcp=${JSON.stringify(mcp)}, skills=${JSON.stringify(skills)}, prompts=${JSON.stringify(data.prompts)});`;
};

/**
 * Whether a new agent sets anything AddWorkspace does not accept (model,
 * built-in tools, execution limits, subagents, hooks, greeting), so it needs
 * an EditWorkspace call once it exists. That call resends everything, since
 * EditWorkspace treats omitted mcp/skills/prompts as empty.
 */
export const agentNeedsFollowUpEdit = (data: AgentFormValues): boolean =>
	Boolean(
		data.modelId ||
			!data.useDefaultAgentTools ||
			data.maxTurns ||
			data.maxReflections ||
			data.maxSeconds ||
			data.maxSubagentDepth ||
			data.maxSubagentsPerRun ||
			data.maxSpawnsPerTurn ||
			data.subagents.some((s) => s.workspaceId) ||
			data.disabledDefaultTools.length > 0 ||
			data.hooks.length > 0 ||
			data.greeting ||
			data.greetingEnabled,
	);

// ---------------------------------------------------------------------------
// Decisions the form's fields apply, kept here so they are plain and tested.
// ---------------------------------------------------------------------------

/** Built-in tools whose name, title or description contains `search` (case-insensitive). */
export const filterDefaultTools = <T extends AgentDefaultTool>(
	tools: T[],
	search: string,
): T[] => {
	const query = search.trim().toLowerCase();
	if (!query) return tools;
	return tools.filter((tool) =>
		[tool.title, tool.name, tool.description].some((text) =>
			text?.toLowerCase().includes(query),
		),
	);
};

/**
 * The disabled-tools list after turning one tool on or off. The form stores what is disabled,
 * so a tool the backend adds later is on by default.
 */
export const toggleDefaultTool = (
	disabled: string[],
	name: string,
	enabled: boolean,
): string[] => {
	const next = new Set(disabled);
	if (enabled) next.delete(name);
	else next.add(name);
	return [...next];
};

/** The disabled-tools list after turning off every tool in `tools`. */
export const disableAllDefaultTools = (
	disabled: string[],
	tools: AgentDefaultTool[],
): string[] => [...new Set([...disabled, ...tools.map((tool) => tool.name)])];

/**
 * Hook kinds still offered in the add menu. A no-param kind (git_commit, log_tools, ppt_to_pdf)
 * is meaningless twice, so it drops out once present; `pixel` stays, since distinct pixel
 * expressions are legitimate.
 */
export const getAddableHookKinds = (
	knownKinds: string[],
	hooks: AgentHook[],
): string[] =>
	knownKinds.filter(
		(kind) =>
			kind === PIXEL_HOOK_KIND ||
			!hooks.some((hook) => hook.kind === kind),
	);

/** A new hook of `kind`, with the empty fields the `pixel` kind needs. */
export const createAgentHook = (kind: string): AgentHook =>
	kind === PIXEL_HOOK_KIND ? { kind, pixel: "", events: [] } : { kind };

/** The subagents list after adding or removing one workspace. */
export const toggleSubagent = (
	subagents: AgentFormValues["subagents"],
	workspaceId: string,
	selected: boolean,
): AgentFormValues["subagents"] =>
	selected
		? [...subagents, { workspaceId }]
		: subagents.filter((s) => s.workspaceId !== workspaceId);

/** Agents whose name or description contains `search` (case-insensitive). */
export const filterSubagentOptions = <
	T extends { name: string; description?: string },
>(
	agents: T[],
	search: string,
): T[] => {
	const query = search.trim().toLowerCase();
	if (!query) return agents;
	return agents.filter((agent) =>
		[agent.name, agent.description].some((text) =>
			text?.toLowerCase().includes(query),
		),
	);
};

/**
 * The text a model trigger shows for the saved model id: the model's name once it has loaded,
 * the loading label while it loads, else the raw id (a model the user cannot list). Blank when
 * no model is set, so the caller shows its "use the room's model" label.
 */
export const resolveModelLabel = ({
	modelId,
	model,
	isLoading,
	loadingLabel,
}: {
	modelId: string;
	model?: { engine_display_name?: string; engine_name: string };
	isLoading: boolean;
	loadingLabel: string;
}): string => {
	if (model) return model.engine_display_name || model.engine_name;
	if (!modelId) return "";
	return isLoading ? loadingLabel : modelId;
};
