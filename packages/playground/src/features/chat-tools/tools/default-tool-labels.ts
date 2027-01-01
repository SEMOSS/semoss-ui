import { getI18n } from "@semoss/i18n";
import { normalizeFolderPath } from "../folders/folder-path";
import type { DefaultToolName } from "./default-tools";
import { FOLDER_TOOL_NAMES } from "./folder-tools";
import { SKILL_TOOL_NAMES } from "./skill-tools";

/**
 * A path argument for display. Falls back to the raw text when it does not
 * normalize, so a refused path still shows what the model asked for.
 *
 * @param value - The raw argument.
 * @return The path, or a label for the folder root.
 */
const displayPath = (value: unknown): string => {
	try {
		return (
			normalizeFolderPath(value) ||
			getI18n().t("chatTools:tools.rootFolder")
		);
	} catch {
		return typeof value === "string" ? value : "";
	}
};

/**
 * The name the user sees for a default tool, such as "Read File".
 *
 * @param name - A default tool.
 * @return Its translated title.
 */
export const getDefaultToolTitle = (name: DefaultToolName): string =>
	getI18n().t(`chatTools:tools.titles.${name}`);

/**
 * A one-line summary of what a call acts on, such as `reports/q3.md`, shown
 * beside the tool's title while it waits and in its approval card.
 *
 * @param name - A default tool.
 * @param args - The call's arguments.
 * @return The summary.
 */
export const summarizeDefaultToolCall = (
	name: DefaultToolName,
	args: Record<string, unknown>,
): string => {
	switch (name) {
		case FOLDER_TOOL_NAMES.SEARCH:
			return typeof args.query === "string" ? args.query : "";
		case FOLDER_TOOL_NAMES.MOVE:
			return getI18n().t("chatTools:tools.moveSummary", {
				from: displayPath(args.from),
				to: displayPath(args.to),
			});
		case SKILL_TOOL_NAMES.LIST:
			return "";
		case SKILL_TOOL_NAMES.LOAD:
			return [args.skill, args.path]
				.filter((part) => typeof part === "string" && part)
				.join("/");
		default:
			return displayPath(args.path);
	}
};
