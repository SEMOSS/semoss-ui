import { expect, test } from "vitest";
import { existsSync, readdirSync, readFileSync } from "node:fs";
import { dirname, join, relative, resolve } from "node:path";

const FEATURES = resolve(import.meta.dirname, "features");

/** Every source file under a directory, tests left out. */
const listSources = (directory: string): string[] =>
	readdirSync(directory, { withFileTypes: true }).flatMap((entry) => {
		const path = join(directory, entry.name);
		if (entry.isDirectory()) return listSources(path);
		return /\.tsx?$/.test(entry.name) && !/\.test\.tsx?$/.test(entry.name)
			? [path]
			: [];
	});

/** The module specifiers a source file imports or re-exports. */
const readImports = (source: string): string[] =>
	[...source.matchAll(/\bfrom\s+"([^"]+)"|\bimport\s+"([^"]+)"/g)].map(
		(match) => match[1] ?? match[2],
	);

/**
 * Whether a path is a model or store file: plain `.ts`, not a test, a
 * declaration, or a `use-*.ts` hook (how React reads a store).
 */
const isLogicFile = (path: string): boolean =>
	/\.ts$/.test(path) &&
	!/\.d\.ts$/.test(path) &&
	!/(^|[\\/])use-[^\\/]+\.ts$/.test(path);

/** The module specifiers a source file imports as values, type-only imports left out. */
const readValueImports = (source: string): string[] =>
	[
		...source.matchAll(
			/\bimport\s+(?!type\b)[^"]*?\bfrom\s+"([^"]+)"|\bexport\s+(?!type\b)[^"]*?\bfrom\s+"([^"]+)"|\bimport\s+"([^"]+)"/g,
		),
	].map((match) => match[1] ?? match[2] ?? match[3]);

test("model and store files import no React and no component file", () => {
	const violations = listSources(FEATURES)
		.filter(isLogicFile)
		.flatMap((path) => {
			const source = readFileSync(path, "utf8");
			const components = readImports(source).filter(
				(specifier) =>
					specifier.startsWith(".") &&
					existsSync(`${resolve(dirname(path), specifier)}.tsx`),
			);
			const react = readValueImports(source).filter(
				(specifier) =>
					specifier === "react" || specifier === "react-dom",
			);
			return [...components, ...react].map(
				(specifier) => `${relative(FEATURES, path)} -> ${specifier}`,
			);
		});
	// Rules and state sit under the UI: a store that needs something from chat
	// UI takes it as an argument (as `ChatStore` takes its panel blueprints)
	// instead of importing it. A type such as `ReactNode` is not a runtime edge.
	expect(violations).toEqual([]);
});

/**
 * The feature a file under `features/` belongs to, and whether it sits at the
 * feature's top level, where its model and stores are (subfolders are UI).
 */
const placeOf = (path: string): { feature: string; isTopLevel: boolean } => {
	const parts = relative(FEATURES, path).split(/[\\/]/);
	return { feature: parts[0], isTopLevel: parts.length === 2 };
};

/**
 * What a message or tool call store may import at run time from another
 * feature: the room owns them and they hold it only as a handle, and a tool
 * call is part of a message, so a call reads its message only as a type.
 */
const FORBIDDEN_VALUE_IMPORTS: Record<string, readonly string[]> = {
	message: ["room", "tools"],
	"tool-call": ["room", "tools", "message"],
};

test("message and tool call stores sit under the room", () => {
	const violations = listSources(FEATURES)
		.filter(isLogicFile)
		.flatMap((path) => {
			const { feature, isTopLevel } = placeOf(path);
			const forbidden = FORBIDDEN_VALUE_IMPORTS[feature];
			if (!forbidden || !isTopLevel) return [];
			return readValueImports(readFileSync(path, "utf8"))
				.filter((specifier) => specifier.startsWith("."))
				.filter((specifier) =>
					forbidden.includes(
						placeOf(resolve(dirname(path), specifier)).feature,
					),
				)
				.map(
					(specifier) =>
						`${relative(FEATURES, path)} -> ${specifier}`,
				);
		});
	// The room makes messages and calls and runs their turns; a message or a
	// call that imported the room's code back would make a cycle.
	expect(violations).toEqual([]);
});

test("chat source never reads the deployment's theme", () => {
	// The host owns its theme and hands the chat typed options and pieces
	// (`ChatConfig`), so no chat source names the theme's shape or helpers.
	const readers = listSources(FEATURES)
		.filter((path) =>
			/\b(ThemeMap|PlaygroundTheme|DEFAULT_PLAYGROUND_THEME|mergePlaygroundTheme|usePlaygroundServerTheme)\b/.test(
				readFileSync(path, "utf8"),
			),
		)
		.map((path) => relative(FEATURES, path));
	expect(readers).toEqual([]);
});

/**
 * Names the chat's glossary replaced (AGENTS.md, Naming), so the old word for
 * a concept does not come back beside the new one.
 */
const RETIRED_NAMES =
	/\b(newRoomPanels|isNewChat|panelComponents|useDefaultSettingsPages|RoomSearchDialog|RoomLayout|RailItem|ROOM_CONFIGURATION_PANEL|ROOM_AUDIT_LOG_PANEL|NewChatPreferences|CompactStrategyPicker|ToolStore|ToolStatus|toToolStatus|isToolSettled|useTool|RoomSettingsForm|ROOM_SETTINGS_PANEL|DraftSettings|openRoomSettings)\b/;

test("chat source uses one word per concept", () => {
	const users = listSources(FEATURES)
		.filter((path) => RETIRED_NAMES.test(readFileSync(path, "utf8")))
		.map((path) => relative(FEATURES, path));
	expect(users).toEqual([]);
});
