import { expect, test, vi } from "vitest";
import {
	buildSkillToolDefinitions,
	executeSkillTool,
	SKILL_TOOL_NAMES,
} from "./skill-tools";

const reports = { skill_id: "skill-1", name: "Reports" };
const decks = { skill_id: "skill-2", name: "Decks" };

const REPORT_FILES = [
	{
		filePath: "SKILL.md",
		name: "reports",
		description: "Writes the quarterly report",
	},
	{ filePath: "references/style.md", name: "style.md", description: "" },
];

/** Runs pixels against these skill projects; any other one is refused. */
const createRun = (
	projects: Record<string, { files: unknown; text?: string }>,
) =>
	vi.fn(async (pixel: string): Promise<unknown> => {
		const id = /project=\["([^"]*)"\]/.exec(pixel)?.[1] ?? "";
		const project = projects[id];
		if (!project) {
			throw new Error(`${id} cannot be viewed`);
		}
		return pixel.startsWith("ListSkillFiles(")
			? project.files
			: project.text;
	});

test("the list says what each attached skill is for, and which one cannot be read", async () => {
	const run = createRun({ "skill-1": { files: REPORT_FILES } });
	const outcome = await executeSkillTool(
		run,
		[reports, decks],
		SKILL_TOOL_NAMES.LIST,
		{},
	);
	expect(outcome).toEqual({
		isError: false,
		payload: {
			skills: [
				{
					skill: "Reports",
					description: "Writes the quarterly report",
					files: ["SKILL.md", "references/style.md"],
				},
				{ skill: "Decks", error: "skill-2 cannot be viewed" },
			],
		},
		changes: [],
	});
});

test("loading a skill returns its instructions and names its other files", async () => {
	const run = createRun({
		"skill-1": { files: REPORT_FILES, text: "Start with the totals." },
	});
	const outcome = await executeSkillTool(
		run,
		[reports],
		SKILL_TOOL_NAMES.LOAD,
		{ skill: "Reports" },
	);
	expect(run).toHaveBeenCalledWith(
		'ReadSkillFile(project=["skill-1"], filePath=["SKILL.md"]);',
	);
	expect(outcome.payload).toMatchObject({
		skill: "Reports",
		content: "Start with the totals.",
		truncated: false,
		other_files: ["references/style.md"],
	});
});

test("one of a skill's other files loads by its path, a part at a time", async () => {
	const run = createRun({
		"skill-1": { files: REPORT_FILES, text: "one\ntwo\nthree" },
	});
	const outcome = await executeSkillTool(
		run,
		[reports],
		SKILL_TOOL_NAMES.LOAD,
		{ skill: "Reports", path: "/references/style.md", offset: 2, limit: 1 },
	);
	expect(run.mock.calls).toEqual([
		[
			'ReadSkillFile(project=["skill-1"], filePath=["references/style.md"]);',
		],
	]);
	expect(outcome.payload).toMatchObject({
		content: "two\n",
		truncated: true,
		note: "Call skill_load with offset 3 to continue.",
	});
});

test("only an attached skill's own text files are read", async () => {
	const run = createRun({
		"skill-1": { files: REPORT_FILES, text: "text" },
		"skill-2": { files: [], text: "text" },
	});
	for (const args of [
		{ skill: "Decks" },
		{ skill: "skill-2" },
		{},
		{ skill: "Reports", path: "../secrets.md" },
		{ skill: "Reports", path: "assets/logo.png" },
	]) {
		const outcome = await executeSkillTool(
			run,
			[reports],
			SKILL_TOOL_NAMES.LOAD,
			args,
		);
		expect(outcome.isError).toBe(true);
	}
	expect(run).not.toHaveBeenCalled();
});

test("two attached skills with the same name are told apart by their ids", () => {
	const [, load] = buildSkillToolDefinitions({
		skills: [reports, { ...decks, name: "Reports" }],
		executionOf: () => "auto",
	});
	expect(load.inputSchema.properties.skill.enum).toEqual([
		"skill-1",
		"skill-2",
	]);
});
