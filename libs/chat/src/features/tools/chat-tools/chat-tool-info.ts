import { isRecord } from "@semoss/utility/object";
import { isAskExecutionMode } from "../../tool-call/tool-call-execution";

/** One tool in an MCP definition file, as written. */
export type McpTool = Record<string, unknown>;

/**
 * The tools an MCP definition file holds, such as a room's tool file
 * (`mcp/pixel_mcp.json`), the user's connector file, or what `GetMCPTools`
 * returns for a toolbox.
 *
 * @param mcpJson - The parsed file, or anything else when there is none.
 * @returns Its tools, as written; none for a missing or malformed file.
 */
export const readMcpTools = (mcpJson: unknown): McpTool[] =>
	isRecord(mcpJson) && Array.isArray(mcpJson.tools)
		? mcpJson.tools.filter(isRecord)
		: [];

/** One argument a tool takes, as its input schema describes it. */
export interface ChatToolParameter {
	/** The argument's name, as the model passes it. */
	name: string;
	/** What the schema says the argument is for, or `""`. */
	description: string;
	/** Whether the model has to pass it. */
	isRequired: boolean;
}

/** A tool the assistant can use, as Settings' Tools shows it. */
export interface ChatToolInfo {
	/** What the model calls. */
	name: string;
	/** The tool's title, or its name when it has none. */
	title: string;
	/** What the model is told the tool does. */
	description: string;
	/** Whether a call runs on its own or waits for the user. */
	execution: "auto" | "ask";
	/** The arguments the tool takes, required ones first. */
	parameters: ChatToolParameter[];
}

/** A tool in a toolbox, with the reactor it runs. */
export type ToolboxTool = ChatToolInfo & { reactor: string };

/**
 * The arguments an input schema lists, required ones first.
 *
 * @param inputSchema - A tool's JSON schema.
 * @returns The arguments, or none when the schema lists no properties.
 */
export const listToolParameters = (
	inputSchema: unknown,
): ChatToolParameter[] => {
	if (!isRecord(inputSchema) || !isRecord(inputSchema.properties)) {
		return [];
	}
	const required = new Set(
		Array.isArray(inputSchema.required)
			? inputSchema.required.filter(
					(name): name is string => typeof name === "string",
				)
			: [],
	);
	return Object.entries(inputSchema.properties)
		.map(([name, property]) => ({
			name,
			description:
				isRecord(property) && typeof property.description === "string"
					? property.description
					: "",
			isRequired: required.has(name),
		}))
		.sort(
			(first, second) =>
				Number(second.isRequired) - Number(first.isRequired),
		);
};

/**
 * The tools an MCP document offers the assistant, such as a room's tool file
 * (`mcp/pixel_mcp.json`) or what `GetMCPTools` returns for a toolbox. Tools written as `disabled`,
 * which a room's file holds only because the reactor needs at least one, are
 * left out: the assistant is never offered them.
 *
 * @param mcpJson - The parsed MCP document, with its `tools`.
 * @returns The tools, each with the reactor it runs.
 */
export const parseMcpTools = (mcpJson: unknown): ToolboxTool[] =>
	readMcpTools(mcpJson).reduce<ToolboxTool[]>((offered, tool) => {
		if (typeof tool.name !== "string") {
			return offered;
		}
		const meta = isRecord(tool._meta) ? tool._meta : {};
		const execution =
			typeof meta.SMSS_MCP_EXECUTION === "string"
				? meta.SMSS_MCP_EXECUTION
				: undefined;
		if (execution === "disabled") {
			return offered;
		}
		offered.push({
			name: tool.name,
			reactor:
				typeof meta.SMSS_FUNCTION_NAME === "string"
					? meta.SMSS_FUNCTION_NAME
					: tool.name,
			title:
				typeof tool.title === "string" && tool.title
					? tool.title
					: tool.name,
			description:
				typeof tool.description === "string" ? tool.description : "",
			execution: isAskExecutionMode(execution) ? "ask" : "auto",
			parameters: listToolParameters(tool.inputSchema),
		});
		return offered;
	}, []);
