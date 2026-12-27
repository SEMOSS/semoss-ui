// Playground-specific lazy translations.
//
// `mcp` resolves to the playground's own copy (it intentionally overrides the
// shared MCP namespace); `prompts` comes from the shared selectors.
import type { LazyResources } from "./types";

export const playgroundResources: LazyResources = {
	ns: [
		"common",
		"notifications",
		"validation",
		"login",
		"prompts",
		"auditlog",
		"members",
		"agent",
		"transcript",
		"a2ui",
		"mcp",
		"chat",
		"knowledge",
		"room",
		"sidebar",
		"tool",
		"tour",
		"workspace",
		"mobile",
		"chatTools",
		"chatConnectors",
		"connectors",
	],
	load: {
		// Used on demand by Collaboration, which shares this loader.
		twinStudio: (l) =>
			import(`./locales/${l}/collaboration/twin-studio.json`),
		// core
		common: (l) => import(`./locales/${l}/common.json`),
		notifications: (l) => import(`./locales/${l}/notifications.json`),
		validation: (l) => import(`./locales/${l}/validation.json`),
		// the shared sign in form, shown before any app loads
		login: (l) => import(`./locales/${l}/shared/login.json`),
		// shared
		prompts: (l) => import(`./locales/${l}/shared/prompts.json`),
		auditlog: (l) => import(`./locales/${l}/shared/auditlog.json`),
		members: (l) => import(`./locales/${l}/shared/members.json`),
		agent: (l) => import(`./locales/${l}/shared/agent.json`),
		// how a chat reply's reasoning and tool calls read, in every chat
		transcript: (l) => import(`./locales/${l}/shared/transcript.json`),
		// the agent-generated interfaces (A2UI) shown in a chat
		a2ui: (l) => import(`./locales/${l}/shared/a2ui.json`),
		// connectors: the Microsoft 365 and Google Workspace viewers
		connectors: (l) => import(`./locales/${l}/connectors/connectors.json`),
		// playground (note: playground/mcp.json overrides shared/mcp.json)
		mcp: (l) => import(`./locales/${l}/playground/mcp.json`),
		chat: (l) => import(`./locales/${l}/playground/chat.json`),
		knowledge: (l) => import(`./locales/${l}/playground/knowledge.json`),
		room: (l) => import(`./locales/${l}/playground/room.json`),
		sidebar: (l) => import(`./locales/${l}/playground/sidebar.json`),
		tool: (l) => import(`./locales/${l}/playground/tool.json`),
		tour: (l) => import(`./locales/${l}/playground/tour.json`),
		workspace: (l) => import(`./locales/${l}/playground/workspace.json`),
		mobile: (l) => import(`./locales/${l}/playground/mobile.json`),
		// the default tools and the Tools section of Settings
		chatTools: (l) => import(`./locales/${l}/playground/chat-tools.json`),
		// the Microsoft 365 and Google Workspace connectors in a chat
		chatConnectors: (l) =>
			import(`./locales/${l}/playground/chat-connectors.json`),
	},
};
