import type { PixelMessageToolCallPart } from "@/types";
import { getToolEngineId } from "@/utility/mcp-utils";
import type { FolderToolDefinition } from "./folder-tools";

/** Tool names advertised to a normal Playground chat without a toolbox. */
export const BROWSER_TOOL_NAMES = {
	OPEN: "open_browser",
	RECORD: "record_browser_session",
	FIND: "find_browser_recordings",
	REPLAY: "replay_browser_recording",
} as const;

export type BrowserToolName =
	(typeof BROWSER_TOOL_NAMES)[keyof typeof BROWSER_TOOL_NAMES];

type ToolCall = PixelMessageToolCallPart["toolCall"];

const START_URL = {
	type: "string",
	description: "Website URL. Bare hostnames use HTTPS.",
};
const EXACT_FILE = {
	type: "string",
	description: "Exact JSON filename from the current room's recording list.",
};

/** Browser tools use the same tool definition shape as the room's file tools. */
export const BROWSER_TOOL_DEFINITIONS: readonly (Omit<
	FolderToolDefinition,
	"name"
> & { name: BrowserToolName })[] = [
	{
		name: BROWSER_TOOL_NAMES.OPEN,
		title: "Open Browser",
		description:
			"Open the native Browser in this Playground room, without recording. Omit start_url to open the browser without navigating.",
		inputSchema: {
			type: "object",
			properties: { start_url: START_URL },
			required: [],
		},
	},
	{
		name: BROWSER_TOOL_NAMES.RECORD,
		title: "Record Browser Session",
		description:
			"Open the Browser at start_url and start recording once the user opens the tool. Saving returns the recording to the current Playground room.",
		inputSchema: {
			type: "object",
			properties: {
				start_url: START_URL,
				recording_name_hint: {
					type: "string",
					description: "Short name for the recording.",
				},
			},
			required: ["start_url"],
		},
	},
	{
		name: BROWSER_TOOL_NAMES.FIND,
		title: "Find Browser Recordings",
		description:
			"Find saved browser recordings in the current room. Use this before replay if the user did not give an exact filename. Present the closest matches and ask which to replay if unclear.",
		inputSchema: {
			type: "object",
			properties: {
				query: {
					type: "string",
					description:
						"Description to match. Leave empty to list recent recordings.",
				},
				max_candidates: {
					type: "integer",
					minimum: 1,
					maximum: 50,
					description: "Number of results to return. Defaults to 20.",
				},
			},
			required: [],
		},
	},
	{
		name: BROWSER_TOOL_NAMES.REPLAY,
		title: "Replay Browser Recording",
		description:
			"Replay a confirmed recording from the current room once the user opens the tool. Use Find Browser Recordings to resolve a description to an exact filename first.",
		inputSchema: {
			type: "object",
			properties: {
				recording_file: EXACT_FILE,
				param_values: {
					type: "object",
					description:
						"Optional input values requested by the recording.",
				},
			},
			required: ["recording_file"],
		},
	},
];

/** Only unowned calls can be built-ins. Toolbox calls retain their own execution path. */
export const isBuiltInBrowserCall = (call: ToolCall): boolean =>
	!call.server_tool &&
	!getToolEngineId(call._meta) &&
	isBrowserToolName(call.name);

/** Checks whether a model-facing name belongs to the built-in browser tools. */
export const isBrowserToolName = (name: string): name is BrowserToolName =>
	BROWSER_TOOL_DEFINITIONS.some((tool) => tool.name === name);

/** Whether a room already advertises the Browser Automation toolbox. */
export const hasLegacyBrowserToolbox = (
	toolboxes: readonly { id: string }[] = [],
): boolean =>
	toolboxes.some(
		({ id }) =>
			id === "browser-automation" ||
			id === "platform__browser-automation",
	);

/** Defaults to asking before recording or replaying. */
export const getUsualBrowserToolExecution = (
	name: BrowserToolName,
): "auto" | "ask" =>
	name === BROWSER_TOOL_NAMES.OPEN || name === BROWSER_TOOL_NAMES.FIND
		? "auto"
		: "ask";
