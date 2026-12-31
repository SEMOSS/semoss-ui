// Client-specific lazy translations.
//
// Core + shared + githubApp + databaseWorkbench + appBranches namespaces are preloaded; the
// embedded workspace terminal's namespaces (console/file/chrome/dialog) are
// loadable on demand (see preloadNamespaces) so they don't weigh down first
// paint.
import type { LazyResources } from "./types";

export const clientResources: LazyResources = {
	ns: [
		"common",
		"notifications",
		"validation",
		"login",
		"mcp",
		"prompts",
		"auditlog",
		"members",
		"agent",
		"transcript",
		"githubApp",
		"databaseWorkbench",
		"appBranches",
		"themeEditor",
		"catalog",
	],
	load: {
		// core
		common: (l) => import(`./locales/${l}/common.json`),
		notifications: (l) => import(`./locales/${l}/notifications.json`),
		validation: (l) => import(`./locales/${l}/validation.json`),
		// the shared sign in form, shown before any app loads
		login: (l) => import(`./locales/${l}/shared/login.json`),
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
		catalog: (l) => import(`./locales/${l}/client/catalog.json`),
		githubApp: (l) => import(`./locales/${l}/client/githubApp.json`),
		themeEditor: (l) => import(`./locales/${l}/client/themeEditor.json`),
		// the database workbench's columns panel and CSV upload dialog
		databaseWorkbench: (l) =>
			import(`./locales/${l}/client/databaseWorkbench.json`),
		// working on a branch of an app in the code workbench
		appBranches: (l) => import(`./locales/${l}/client/appBranches.json`),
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
