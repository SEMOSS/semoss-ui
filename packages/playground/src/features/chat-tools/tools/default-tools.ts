import { isRecord } from "@semoss/utility/object";
import {
	BROWSER_TOOL_NAMES,
	type BrowserToolName,
	getUsualBrowserToolExecution,
	isBrowserToolName,
} from "./browser-tools";
import {
	FOLDER_TOOL_NAMES,
	type FolderToolExecution,
	type FolderToolName,
	getUsualFolderToolExecution,
} from "./folder-tools";

/** A file or browser tool with a mode the room can configure. */
export type DefaultToolName = FolderToolName | BrowserToolName;

/** The built-in controls shown in a room’s tool settings. */
export const DEFAULT_TOOL_NAMES: readonly DefaultToolName[] = [
	...Object.values(FOLDER_TOOL_NAMES),
	...Object.values(BROWSER_TOOL_NAMES),
];

const usualExecutionFor = (name: DefaultToolName) =>
	isBrowserToolName(name)
		? getUsualBrowserToolExecution(name)
		: getUsualFolderToolExecution(name);

/**
 * How a default tool runs: on its own, once the user approves each call, or
 * not at all, which leaves it out of the messages. The same words a room
 * toolbox uses for its tools.
 */
export type DefaultToolMode = FolderToolExecution | "disabled";

/** Every mode, in the order the settings list them. */
export const DEFAULT_TOOL_MODES: readonly DefaultToolMode[] = [
	"auto",
	"ask",
	"disabled",
];

const isMode = (value: unknown): value is DefaultToolMode =>
	DEFAULT_TOOL_MODES.includes(value as DefaultToolMode);

/**
 * How a chat runs one default tool, from its `defaultTools` option. A tool
 * the option does not name runs its usual way, reading on its own and
 * changing once approved, so a chat that never changed them, or a tool added
 * later, needs nothing stored.
 *
 * @param setting - The chat's `defaultTools` option.
 * @param name - The tool.
 * @return Its mode.
 */
export const getDefaultToolMode = (
	setting: unknown,
	name: DefaultToolName,
): DefaultToolMode => {
	const stored = isRecord(setting) ? setting[name] : undefined;
	return isMode(stored) ? stored : usualExecutionFor(name);
};

/**
 * The `defaultTools` option after setting one tool's mode. Only tools set
 * apart from their usual way are kept.
 *
 * @param setting - The option as stored.
 * @param name - The tool.
 * @param mode - Its new mode.
 * @return The modes to store, by tool.
 */
export const setDefaultToolMode = (
	setting: unknown,
	name: DefaultToolName,
	mode: DefaultToolMode,
): Partial<Record<DefaultToolName, DefaultToolMode>> => {
	const next: Partial<Record<DefaultToolName, DefaultToolMode>> = {};
	for (const tool of DEFAULT_TOOL_NAMES) {
		const toolMode =
			tool === name ? mode : getDefaultToolMode(setting, tool);
		if (toolMode !== usualExecutionFor(tool)) {
			next[tool] = toolMode;
		}
	}
	return next;
};
