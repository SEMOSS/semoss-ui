import { getErrorMessage } from "@semoss/utility/error";
import { getFileExtension } from "@semoss/utility/file";
import { isRecord } from "@semoss/utility/object";
import {
	type RoomSkill,
	toSkillConfigs,
} from "@/features/room-skills/room-skills";
import type { PixelOutputRunner } from "../folders/asset-folder";
import { normalizeFolderPath } from "../folders/folder-path";
import { isBinaryFileName, sliceTextLines } from "../folders/folder-text";
import {
	DEFAULT_READ_LINES,
	type FolderToolDefinition,
	type FolderToolExecution,
	type FolderToolOutcome,
	MAX_READ_CHARS,
	readInteger,
	readRequiredString,
} from "./folder-tools";

/**
 * The tools a chat reads its attached skills with, as an agent run does with
 * ListSkill and LoadSkill. The names are what the model calls, so they are part
 * of every conversation's history: renaming one strands the calls already made
 * under the old name.
 */
export const SKILL_TOOL_NAMES = {
	LIST: "skill_list",
	LOAD: "skill_load",
} as const;

/** One of the skill tools. */
export type SkillToolName =
	(typeof SKILL_TOOL_NAMES)[keyof typeof SKILL_TOOL_NAMES];

/** A skill tool's definition, in the shape the folder tools are sent in. */
export type SkillToolDefinition = Omit<FolderToolDefinition, "name"> & {
	name: SkillToolName;
};

/** What the skill tool definitions need to know. */
interface SkillToolContext {
	/** The skills attached to the chat, which the definitions name. */
	skills: readonly RoomSkill[];
	/** How each tool runs, or null to leave it out of the definitions. */
	executionOf: (name: SkillToolName) => FolderToolExecution | null;
}

/** An attached skill, the way the model names it. */
interface NamedSkill {
	/** The skill project's id. */
	id: string;
	/** Its name, or its id when another attached skill has the same name. */
	name: string;
}

/** The file that holds a skill's instructions. */
const SKILL_FILE = "SKILL.md";

const ALL_SKILL_TOOLS: readonly string[] = Object.values(SKILL_TOOL_NAMES);

/**
 * Whether a tool call name is one of the skill tools.
 *
 * @param name - The name the model called.
 * @return True for the skill tools.
 */
export const isSkillToolName = (name: string): name is SkillToolName =>
	ALL_SKILL_TOOLS.includes(name);

const toNamedSkills = (skills: readonly RoomSkill[]): NamedSkill[] => {
	const configs = toSkillConfigs(skills);
	return configs.map(({ id, name }) => ({
		id,
		name: configs.some((other) => other.id !== id && other.name === name)
			? id
			: name,
	}));
};

/**
 * The skill tools the model may call. The attached skills are named in
 * `skill_load`, so the model knows of them without listing them first.
 *
 * @param context - The attached skills and how each tool runs.
 * @return The definitions to send with the turn.
 */
export const buildSkillToolDefinitions = ({
	skills,
	executionOf,
}: SkillToolContext): SkillToolDefinition[] => {
	const names = toNamedSkills(skills).map((skill) => skill.name);
	const definitions: SkillToolDefinition[] = [
		{
			name: SKILL_TOOL_NAMES.LIST,
			title: "List Skills",
			description:
				"List the skills attached to this chat, each with what it is for and the files it holds. Use it when the names alone do not say which skill fits the request.",
			inputSchema: { type: "object", properties: {}, required: [] },
		},
		{
			name: SKILL_TOOL_NAMES.LOAD,
			title: "Load Skill",
			description: `Load the instructions of a skill attached to this chat so you can follow them. Call this before starting work the skill covers, rather than working from memory. A skill's other files are listed with its instructions and load the same way, by path. Returns up to ${DEFAULT_READ_LINES} lines per call; use offset and limit to read further.${
				names.length > 0 ? ` Attached skills: ${names.join(", ")}.` : ""
			}`,
			inputSchema: {
				type: "object",
				properties: {
					skill: {
						type: "string",
						description: "The skill to load.",
						...(names.length > 0 ? { enum: names } : {}),
					},
					path: {
						type: "string",
						description: `One of the skill's other files, relative to the skill, such as references/style.md. Leave empty for its instructions, ${SKILL_FILE}.`,
					},
					offset: {
						type: "integer",
						minimum: 1,
						description: "First line to read, counting from 1.",
					},
					limit: {
						type: "integer",
						minimum: 1,
						description: `Most lines to read. Defaults to ${DEFAULT_READ_LINES}.`,
					},
				},
				required: ["skill"],
			},
		},
	];

	return definitions.reduce<SkillToolDefinition[]>((offered, definition) => {
		const execution = executionOf(definition.name);
		if (execution) {
			offered.push(
				execution === "ask"
					? {
							...definition,
							description: `${definition.description} The user approves each call before it runs.`,
						}
					: definition,
			);
		}
		return offered;
	}, []);
};

/**
 * The files of a skill project, as `ListSkillFiles` reports them.
 *
 * @param run - Runs the pixel.
 * @param skillId - The skill project's id.
 * @return Each file's path in the skill and the description it declares.
 */
const listSkillFiles = async (
	run: PixelOutputRunner,
	skillId: string,
): Promise<{ path: string; description: string }[]> => {
	const output = await run(
		`ListSkillFiles(project=[${JSON.stringify(skillId)}]);`,
	);
	return (Array.isArray(output) ? output : [])
		.filter(isRecord)
		.map((row) => ({
			path: String(row.filePath ?? ""),
			description: String(row.description ?? ""),
		}));
};

const listSkills = async (
	run: PixelOutputRunner,
	skills: readonly NamedSkill[],
): Promise<Record<string, unknown>> => ({
	skills: await Promise.all(
		skills.map(async ({ id, name }) => {
			try {
				const files = await listSkillFiles(run, id);
				return {
					skill: name,
					description:
						files.find((file) => file.path === SKILL_FILE)
							?.description ?? "",
					files: files.map((file) => file.path),
				};
			} catch (error) {
				// one skill that cannot be read does not hide the others
				return { skill: name, error: getErrorMessage(error, "") };
			}
		}),
	),
});

const loadSkill = async (
	run: PixelOutputRunner,
	skills: readonly NamedSkill[],
	args: Record<string, unknown>,
): Promise<Record<string, unknown>> => {
	const requested = readRequiredString(args, "skill").trim();
	const skill = skills.find(
		({ id, name }) => name === requested || id === requested,
	);
	if (!skill) {
		throw new Error(
			`No skill named ${requested} is attached to this chat. Attached skills: ${
				skills.map(({ name }) => name).join(", ") || "none"
			}.`,
		);
	}
	const path = normalizeFolderPath(args.path) || SKILL_FILE;
	if (isBinaryFileName(path)) {
		throw new Error(
			`${path} is a ${getFileExtension(path).toUpperCase()} file, which cannot be read as text.`,
		);
	}
	const offset = readInteger(args.offset, 1, 1, Number.MAX_SAFE_INTEGER);
	const limit = readInteger(
		args.limit,
		DEFAULT_READ_LINES,
		1,
		DEFAULT_READ_LINES,
	);

	const text = await run(
		`ReadSkillFile(project=[${JSON.stringify(skill.id)}], filePath=[${JSON.stringify(path)}]);`,
	);
	if (typeof text !== "string") {
		throw new Error(`${path} could not be read.`);
	}
	const slice = sliceTextLines(text, offset, limit, MAX_READ_CHARS);
	// the instructions still help when the other files cannot be listed
	const files =
		path === SKILL_FILE && offset === 1
			? await listSkillFiles(run, skill.id).catch(() => [])
			: [];
	const otherFiles = files
		.map((file) => file.path)
		.filter((file) => file !== SKILL_FILE);

	return {
		skill: skill.name,
		path,
		total_lines: slice.totalLines,
		start_line: slice.startLine,
		end_line: slice.endLine,
		truncated: slice.truncated,
		...(slice.truncated
			? {
					note: `Call ${SKILL_TOOL_NAMES.LOAD} with offset ${slice.endLine + 1} to continue.`,
				}
			: {}),
		content: slice.content,
		...(otherFiles.length > 0 ? { other_files: otherFiles } : {}),
	};
};

/**
 * Run one skill tool call. The files are read from the skill project itself,
 * with the user's own access to it.
 *
 * Never throws: a failure comes back as an outcome with `isError`, carrying
 * an explanation the model reads as the tool result.
 *
 * @param run - Runs a pixel against the room's insight.
 * @param skills - The skills attached to the chat, the only ones it reads.
 * @param name - The tool the model called.
 * @param args - The call's arguments.
 * @return The outcome.
 */
export const executeSkillTool = async (
	run: PixelOutputRunner,
	skills: readonly RoomSkill[],
	name: SkillToolName,
	args: Record<string, unknown>,
): Promise<FolderToolOutcome> => {
	try {
		const named = toNamedSkills(skills);
		return {
			isError: false,
			payload:
				name === SKILL_TOOL_NAMES.LIST
					? await listSkills(run, named)
					: await loadSkill(run, named, args),
			changes: [],
		};
	} catch (error) {
		return {
			isError: true,
			payload: {
				error: getErrorMessage(error, "") || "The operation failed.",
			},
			changes: [],
		};
	}
};
