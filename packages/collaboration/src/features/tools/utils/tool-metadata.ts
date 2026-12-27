import { Env } from "@semoss/sdk";
import { getA2uiSurfaceMode } from "@semoss/shared";
import type { ConversationTool } from "@/features/messages/types/message";
import { collaborationToolViewUri } from "../views/collaboration-tool-catalog";

const SYSTEM_APP_URI = /^system:\/\/([a-zA-Z0-9._-]+)(\/.*)?$/;
const ROOM_MCP_ID = "__room__";

interface ToolUiMetadata {
	loadingMessage?: unknown;
	displayLocation?: unknown;
	resourceURI?: unknown;
	autoOpen?: unknown;
	component?: unknown;
}

function uiMetadata(tool: ConversationTool): ToolUiMetadata | undefined {
	const value = tool.metadata?.SMSS_MCP_UI;
	return typeof value === "object" && value !== null
		? (value as ToolUiMetadata)
		: undefined;
}

type ToolDisplayLocation = "inline" | "sidebar" | "hidden";

/** Keep visual summaries in the workbench for both new and saved calls. */
export function isToolWorkbenchOnly(tool: ConversationTool): boolean {
	return getA2uiSurfaceMode(collaborationToolViewUri(tool)) === "display";
}

/** Resolve the tool's declared display location with Playground defaults. */
export function getToolDisplayLocation(
	tool: ConversationTool,
): ToolDisplayLocation {
	if (isToolWorkbenchOnly(tool)) return "sidebar";
	const display = uiMetadata(tool)?.displayLocation;
	return display === "inline" || display === "sidebar" || display === "hidden"
		? display
		: "sidebar";
}

/** The native component the tool declares for its content (SMSS_MCP_UI.component), if any. */
export function getDeclaredToolComponent(
	tool: ConversationTool,
): string | undefined {
	const component = uiMetadata(tool)?.component;
	return typeof component === "string" && component.trim()
		? component.trim()
		: undefined;
}

/** Reveal completed visual summaries and tools that request automatic opening. */
export function shouldAutoOpenTool(tool: ConversationTool): boolean {
	if (isToolWorkbenchOnly(tool)) return tool.status === "COMPLETED";
	if (
		tool.status === "FAILED" ||
		tool.status === "REJECTED" ||
		tool.status === "CANCELLED"
	) {
		return false;
	}
	return uiMetadata(tool)?.autoOpen === true;
}

const TOOL_VERBS: Record<string, string> = {
	list: "Listing",
	search: "Searching",
	read: "Reading",
	get: "Getting",
	find: "Finding",
	fetch: "Fetching",
	check: "Checking",
	load: "Loading",
	create: "Creating",
	update: "Updating",
	write: "Writing",
	edit: "Editing",
	delete: "Deleting",
	send: "Sending",
	run: "Running",
};

/** "ListChatMessages" -> { verb: "Listing", noun: "chat messages" } when the leading word is a known verb. */
function splitToolName(name: string): { verb: string; noun: string } | null {
	const [first, ...rest] = name
		.replace(/([a-z0-9])([A-Z])/g, "$1 $2")
		.split(/[\s_.-]+/)
		.filter(Boolean)
		.map((word) => word.toLowerCase());
	const verb = first ? TOOL_VERBS[first] : undefined;
	return verb && rest.length ? { verb, noun: rest.join(" ") } : null;
}

function originalToolName(tool: ConversationTool): string {
	const originalName = tool.metadata?.SMSS_ORIGINAL_TOOL_NAME;
	return typeof originalName === "string" ? originalName : tool.name;
}

export function getToolLoadingMessage(tool: ConversationTool): string {
	const message = uiMetadata(tool)?.loadingMessage;
	if (tool.title === "Loading tool…") return tool.title;
	if (tool.status === "QUEUED")
		return `Waiting to run ${tool.title || tool.name}…`;
	if (typeof message === "string" && message.trim()) return message.trim();
	const name = originalToolName(tool);
	const activities: Record<string, string> = {
		SearchMail: "Searching relevant emails…",
		ReadThread: "Reading matching conversations…",
		ListTopics: "Finding conversation topics…",
		LoadSkill: "Reading task instructions…",
		WriteFile: "Writing a file…",
		EditFile: "Updating a file…",
		MultiEdit: "Updating files…",
		WaitForSubAgent: "Waiting for another agent…",
	};
	const split = splitToolName(name);
	return (
		activities[name] ??
		(split
			? `${split.verb} ${split.noun}\u2026`
			: `Running ${tool.title || tool.name}…`)
	);
}

/** What a finished tool produced, for stage text like "Reviewing mail results". */
export function getToolResultLabel(tool: ConversationTool): string {
	const name = originalToolName(tool);
	const results: Record<string, string> = {
		SearchMail: "mail results",
		ReadThread: "the conversation",
		ListTopics: "the topics",
		LoadSkill: "the task instructions",
	};
	return results[name] ?? splitToolName(name)?.noun ?? "the results";
}

/** Resolve a declared MCP UI resource, falling back to the JSON tool view. */
export function resolveToolUiUrl(
	tool: ConversationTool,
	isBlocks = false,
): string | undefined {
	const resource = uiMetadata(tool)?.resourceURI;
	if (typeof resource !== "string" || !resource) return undefined;

	const system = SYSTEM_APP_URI.exec(resource);
	if (system) return `../../${system[1]}/dist${system[2] ?? "/"}`;
	if (
		resource.startsWith("system://") ||
		(/^[a-z][a-z0-9+.-]*:/i.test(resource) && !/^https?:/i.test(resource))
	)
		return undefined;
	if (/^https?:\/\//.test(resource)) return resource;

	const engineId = tool.metadata?.SMSS_ENGINE_ID;
	const projectId = tool.metadata?.SMSS_PROJECT_ID;
	const ownerId =
		typeof engineId === "string" && engineId
			? engineId
			: typeof projectId === "string"
				? projectId
				: "";
	if (!ownerId || ownerId === ROOM_MCP_ID) return undefined;

	const path = resource.startsWith("/") ? resource : `/${resource}`;
	if (isBlocks)
		return `${import.meta.env.VITE_PLATFORM_URL || "../../client/dist"}/#/s/${ownerId}${path}`;
	return `${Env.MODULE}/public_home/${ownerId}/portals${path}`;
}
