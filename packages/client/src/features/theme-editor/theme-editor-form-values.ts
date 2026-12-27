import {
	type ClientTheme,
	type CollaborationTheme,
	DEFAULT_PLATFORM_THEME,
	PLATFORM_THEME_VERSION,
	type PlatformThemeMap,
	type PlaygroundTheme,
	parsePlatformTheme,
} from "@semoss/shared";
import { z } from "@semoss/ui/form";

/** A sidebar item as the form edits it: every value is set, so each input stays controlled. */
export type ThemeEditorSidebarItem = Required<
	PlaygroundTheme["navigation"]["headerItems"][number]
>;

/**
 * The playground section as the form edits it. Values typed as text in the form (JSON, lists,
 * numbers, optional choices) are strings here and become theme values on save.
 */
export interface ThemeEditorPlaygroundValues
	extends Omit<PlaygroundTheme, "navigation" | "chat"> {
	navigation: Omit<
		PlaygroundTheme["navigation"],
		"tour" | "headerItems" | "footerItems"
	> & {
		headerItems: ThemeEditorSidebarItem[];
		footerItems: ThemeEditorSidebarItem[];
		/** JSON. */
		tour: string;
	};
	chat: Omit<
		PlaygroundTheme["chat"],
		| "defaults"
		| "defaultTools"
		| "toolAutoExecutionLimit"
		| "allowedFileTypes"
		| "allowedUrlPrefixes"
		| "gracefulErrors"
		| "systemPromptVars"
		| "preChatTool"
	> & {
		defaults: {
			/** JSON. */
			model: string;
			/** A number from 0 to 1, or empty for the model's own. */
			temperature: string;
			/** `chat`, `agent`, or `default` for the app's choice. */
			mode: "chat" | "agent" | "default";
			agentId: string;
		};
		/** JSON. */
		defaultTools: string;
		/** A whole number, or empty for no limit. */
		toolAutoExecutionLimit: string;
		/** Comma-separated. */
		allowedFileTypes: string;
		/** Comma-separated. */
		allowedUrlPrefixes: string;
		/** JSON. */
		gracefulErrors: string;
		/** JSON. */
		systemPromptVars: string;
		/** JSON. */
		preChatTool: string;
	};
}

/** What the theme form edits: the theme's name and each app's section. */
export interface ThemeEditorFormValues {
	name: string;
	client: ClientTheme;
	playground: ThemeEditorPlaygroundValues;
	collaboration: CollaborationTheme;
}

/** Messages the schema shows, translated by the caller. */
export interface ThemeEditorFormMessages {
	nameRequired: string;
	invalidJson: string;
	invalidTemperature: string;
	invalidLimit: string;
}

const toJson = (value: unknown): string =>
	value === undefined ? "" : JSON.stringify(value, null, 2);

/** Parse typed JSON; empty text is no value. Throws on invalid JSON. */
const fromJson = (text: string): unknown =>
	text.trim() ? JSON.parse(text) : undefined;

const isJson = (text: string): boolean => {
	try {
		fromJson(text);
		return true;
	} catch {
		return false;
	}
};

const fromList = (text: string): string[] =>
	text
		.split(",")
		.map((item) => item.trim())
		.filter(Boolean);

const toSidebarItem = (
	item: PlaygroundTheme["navigation"]["headerItems"][number],
): ThemeEditorSidebarItem => ({
	...item,
	iconDark: item.iconDark ?? "",
	tooltip: item.tooltip ?? "",
});

/**
 * The form's rules. Only what the admin types as text is checked; the theme parse on save drops
 * anything else an app cannot read, such as an unsafe image.
 *
 * @param messages - The translated messages.
 * @returns The schema.
 */
export const buildThemeEditorSchema = (messages: ThemeEditorFormMessages) =>
	z
		.custom<ThemeEditorFormValues>(
			(value) => typeof value === "object" && value !== null,
		)
		.superRefine((values, context) => {
			const { navigation, chat } = values.playground;
			const fail = (path: string[], message: string) =>
				context.addIssue({ code: "custom", path, message });
			if (!values.name.trim()) fail(["name"], messages.nameRequired);
			const jsonFields: [string[], string][] = [
				[["playground", "navigation", "tour"], navigation.tour],
				[
					["playground", "chat", "defaults", "model"],
					chat.defaults.model,
				],
				[["playground", "chat", "defaultTools"], chat.defaultTools],
				[["playground", "chat", "gracefulErrors"], chat.gracefulErrors],
				[
					["playground", "chat", "systemPromptVars"],
					chat.systemPromptVars,
				],
				[["playground", "chat", "preChatTool"], chat.preChatTool],
			];
			for (const [path, text] of jsonFields) {
				if (!isJson(text)) fail(path, messages.invalidJson);
			}
			const temperature = chat.defaults.temperature.trim();
			if (
				temperature &&
				!(Number(temperature) >= 0 && Number(temperature) <= 1)
			) {
				fail(
					["playground", "chat", "defaults", "temperature"],
					messages.invalidTemperature,
				);
			}
			const limit = chat.toolAutoExecutionLimit.trim();
			if (
				limit &&
				!(Number.isInteger(Number(limit)) && Number(limit) >= 0)
			) {
				fail(
					["playground", "chat", "toolAutoExecutionLimit"],
					messages.invalidLimit,
				);
			}
		});

/**
 * A theme as the form edits it.
 *
 * @param name - The theme's name.
 * @param theme - The theme.
 * @returns The form values.
 */
export const toThemeEditorFormValues = (
	name: string,
	theme: PlatformThemeMap = DEFAULT_PLATFORM_THEME,
): ThemeEditorFormValues => {
	const { navigation, chat } = theme.playground;
	return {
		name,
		client: theme.client,
		collaboration: theme.collaboration,
		playground: {
			...theme.playground,
			navigation: {
				...navigation,
				headerItems: navigation.headerItems.map(toSidebarItem),
				footerItems: navigation.footerItems.map(toSidebarItem),
				tour: toJson(navigation.tour),
			},
			chat: {
				...chat,
				defaults: {
					model: toJson(chat.defaults.model),
					temperature: chat.defaults.temperature?.toString() ?? "",
					mode: chat.defaults.mode ?? "default",
					agentId: chat.defaults.agentId ?? "",
				},
				defaultTools: toJson(chat.defaultTools),
				toolAutoExecutionLimit:
					chat.toolAutoExecutionLimit?.toString() ?? "",
				allowedFileTypes: chat.allowedFileTypes.join(", "),
				allowedUrlPrefixes: chat.allowedUrlPrefixes.join(", "),
				gracefulErrors: toJson(chat.gracefulErrors),
				// empty text for none, so the field starts blank rather than `{}` or `null`
				systemPromptVars: Object.keys(chat.systemPromptVars).length
					? toJson(chat.systemPromptVars)
					: "",
				preChatTool: chat.preChatTool ? toJson(chat.preChatTool) : "",
			},
		},
	};
};

/**
 * The theme the form's values describe, parsed like a saved theme so only what an app can read
 * is kept. Text that is not valid yet, such as half-typed JSON, leaves its value at the default,
 * so the live preview can follow every keystroke.
 *
 * @param values - The form values.
 * @returns The theme.
 */
export const fromThemeEditorFormValues = (
	values: ThemeEditorFormValues,
): PlatformThemeMap => {
	const { navigation, chat } = values.playground;
	const json = (text: string) => (isJson(text) ? fromJson(text) : undefined);
	const number = (text: string) =>
		text.trim() && Number.isFinite(Number(text)) ? Number(text) : undefined;
	return parsePlatformTheme({
		version: PLATFORM_THEME_VERSION,
		client: values.client,
		collaboration: values.collaboration,
		playground: {
			...values.playground,
			navigation: { ...navigation, tour: json(navigation.tour) },
			chat: {
				...chat,
				defaults: {
					model: json(chat.defaults.model),
					temperature: number(chat.defaults.temperature),
					mode:
						chat.defaults.mode === "default"
							? undefined
							: chat.defaults.mode,
					agentId: chat.defaults.agentId.trim() || undefined,
				},
				defaultTools: json(chat.defaultTools),
				toolAutoExecutionLimit:
					number(chat.toolAutoExecutionLimit) ?? null,
				allowedFileTypes: fromList(chat.allowedFileTypes),
				allowedUrlPrefixes: fromList(chat.allowedUrlPrefixes),
				gracefulErrors: json(chat.gracefulErrors),
				systemPromptVars: json(chat.systemPromptVars),
				preChatTool: json(chat.preChatTool),
			},
		},
	});
};
