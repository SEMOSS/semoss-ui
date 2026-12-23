import { describe, expect, it } from "vitest";
import { AGENT_FORM_DEFAULT_VALUES, type AgentWorkspace } from "./agent.types";
import {
	agentNeedsFollowUpEdit,
	buildAddWorkspacePixel,
	buildEditWorkspacePixel,
	createAgentHook,
	disableAllDefaultTools,
	filterDefaultTools,
	filterSubagentOptions,
	getAddableHookKinds,
	resolveModelLabel,
	toAgentFormValues,
	toggleDefaultTool,
	toggleSubagent,
} from "./agent-form-model";

const TOOLS = [
	{ name: "read_file", title: "Read File", description: "Opens a file" },
	{ name: "run_sql", description: "Runs a query" },
];

describe("built-in tools", () => {
	it("filters by name, title or description", () => {
		expect(filterDefaultTools(TOOLS, "  ")).toEqual(TOOLS);
		expect(filterDefaultTools(TOOLS, "QUERY")).toEqual([TOOLS[1]]);
		expect(filterDefaultTools(TOOLS, "read")).toEqual([TOOLS[0]]);
	});

	it("stores what is disabled", () => {
		expect(toggleDefaultTool([], "run_sql", false)).toEqual(["run_sql"]);
		expect(toggleDefaultTool(["run_sql"], "run_sql", true)).toEqual([]);
		expect(toggleDefaultTool(["a"], "a", false)).toEqual(["a"]);
	});

	it("disables every listed tool and keeps unknown names", () => {
		expect(disableAllDefaultTools(["legacy", "run_sql"], TOOLS)).toEqual([
			"legacy",
			"run_sql",
			"read_file",
		]);
	});
});

describe("hooks", () => {
	it("offers a no-param kind once but pixel repeatedly", () => {
		const hooks = [{ kind: "git_commit" }, { kind: "pixel", pixel: "x" }];
		expect(
			getAddableHookKinds(["git_commit", "pixel", "log_tools"], hooks),
		).toEqual(["pixel", "log_tools"]);
	});

	it("starts a pixel hook empty and others bare", () => {
		expect(createAgentHook("pixel")).toEqual({
			kind: "pixel",
			pixel: "",
			events: [],
		});
		expect(createAgentHook("log_tools")).toEqual({ kind: "log_tools" });
	});
});

describe("subagents", () => {
	it("adds and removes by workspace id", () => {
		const added = toggleSubagent([], "w1", true);
		expect(added).toEqual([{ workspaceId: "w1" }]);
		expect(toggleSubagent(added, "w1", false)).toEqual([]);
	});

	it("filters by name or description", () => {
		const rows = [
			{ name: "Analyst", description: "SQL helper" },
			{ name: "Writer" },
		];
		expect(filterSubagentOptions(rows, "sql")).toEqual([rows[0]]);
		expect(filterSubagentOptions(rows, "")).toEqual(rows);
	});
});

describe("resolveModelLabel", () => {
	const loadingLabel = "Loading";
	it("shows the name, the loading label, the raw id, or blank", () => {
		expect(
			resolveModelLabel({
				modelId: "m",
				model: { engine_name: "gpt", engine_display_name: "GPT" },
				isLoading: false,
				loadingLabel,
			}),
		).toBe("GPT");
		expect(
			resolveModelLabel({ modelId: "m", isLoading: true, loadingLabel }),
		).toBe("Loading");
		expect(
			resolveModelLabel({ modelId: "m", isLoading: false, loadingLabel }),
		).toBe("m");
		expect(
			resolveModelLabel({ modelId: "", isLoading: false, loadingLabel }),
		).toBe("");
	});
});

describe("workspace mapping and pixels", () => {
	const workspace = {
		name: "Bot",
		description: "d",
		system_prompt: "sp",
		mcp: [
			{ id: "k", name: "kb", display_name: "Knowledge", type: "VECTOR" },
			{ id: "t", name: "tool", type: "FUNCTION" },
		],
		skills: [],
		prompts: [{ id: "p1", name: "P", type: "x" }],
		config_json: { budgets: { max_turns: 5 }, model_id: "m" },
	} as unknown as AgentWorkspace;

	it("splits knowledge from toolboxes and stringifies limits", () => {
		const values = toAgentFormValues(workspace);
		expect(values.knowledge.map((m) => m.name)).toEqual(["Knowledge"]);
		expect(values.toolboxes.map((m) => m.id)).toEqual(["t"]);
		expect(values.maxTurns).toBe("5");
		expect(values.modelId).toBe("m");
		expect(values.prompts).toEqual(["p1"]);
	});

	it("needs a follow-up edit only for what AddWorkspace cannot take", () => {
		expect(agentNeedsFollowUpEdit(AGENT_FORM_DEFAULT_VALUES)).toBe(false);
		expect(
			agentNeedsFollowUpEdit({
				...AGENT_FORM_DEFAULT_VALUES,
				maxTurns: "3",
			}),
		).toBe(true);
	});

	it("drops an untouched pixel hook and empty subagents from the edit call", () => {
		const pixel = buildEditWorkspacePixel("w", {
			...AGENT_FORM_DEFAULT_VALUES,
			hooks: [{ kind: "pixel", pixel: "" }, { kind: "git_commit" }],
			subagents: [{ workspaceId: "" }],
		});
		expect(pixel).toContain('hooks=[{"kind":"git_commit"}]');
		expect(pixel).toContain("subagents=[]");
	});

	it("builds the add call from the basics", () => {
		expect(
			buildAddWorkspacePixel({ ...AGENT_FORM_DEFAULT_VALUES, name: "A" }),
		).toMatch(/^AddWorkspace\(name="A"/);
	});
});
