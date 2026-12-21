// Client-specific lazy translations.
//
// Core + shared + githubApp + databaseWorkbench + catalogDependencies
// namespaces are preloaded; the embedded workspace terminal's namespaces
// (console/file/chrome/dialog) are loadable on demand (see preloadNamespaces)
// so they don't weigh down first paint.
import type { LazyResources } from "./types";

export const clientResources: LazyResources = {
	ns: [
		"common",
		"notifications",
		"validation",
		"mcp",
		"prompts",
		"auditlog",
		"members",
		"agent",
		"transcript",
		"githubApp",
		"databaseWorkbench",
		"catalogDependencies",
	],
	load: {
		// core
		common: (l) => import(`./locales/${l}/common.json`),
		notifications: (l) => import(`./locales/${l}/notifications.json`),
		validation: (l) => import(`./locales/${l}/validation.json`),
		// shared (MCP + prompt selectors + audit log + members + agent view)
		mcp: (l) => import(`./locales/${l}/shared/mcp.json`),
		prompts: (l) => import(`./locales/${l}/shared/prompts.json`),
		auditlog: (l) => import(`./locales/${l}/shared/auditlog.json`),
		members: (l) => import(`./locales/${l}/shared/members.json`),
		agent: (l) => import(`./locales/${l}/shared/agent.json`),
		// how a chat reply's reasoning and tool calls read, in every chat
		transcript: (l) => import(`./locales/${l}/shared/transcript.json`),
		// client
		adminTheme: (l) => import(`./locales/${l}/client/adminTheme.json`),
		githubApp: (l) => import(`./locales/${l}/client/githubApp.json`),
		// the database workbench's columns panel and CSV upload dialog
		databaseWorkbench: (l) =>
			import(`./locales/${l}/client/databaseWorkbench.json`),
		// a dependency's name (its alias) in the Ontology tab and the Code
		// workbench's Engines panel
		catalogDependencies: (l) =>
			import(`./locales/${l}/client/catalogDependencies.json`),
		// Microsoft 365 and Google Workspace viewers, fetched when a viewer
		// first mounts
		connectors: (l) => import(`./locales/${l}/connectors/connectors.json`),
		// embedded terminal — fetched on demand when the terminal panel mounts
		console: (l) => import(`./locales/${l}/terminal/console.json`),
		file: (l) => import(`./locales/${l}/terminal/file.json`),
		chrome: (l) => import(`./locales/${l}/terminal/chrome.json`),
		dialog: (l) => import(`./locales/${l}/terminal/dialog.json`),
	},
};
