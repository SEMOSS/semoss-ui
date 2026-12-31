import {
	type ConnectorService,
	findConnectorTool,
} from "@/features/connectors/connector.catalog";
import type { PixelMessageToolCallPart } from "@/types";
import { getToolEngineId, ROOM_MCP_ID } from "@/utility/mcp-utils";
import { isDefaultToolName } from "./default-tools";

type ToolCall = PixelMessageToolCallPart["toolCall"];

/**
 * Whether a tool call is one of the default tools, which the browser runs.
 *
 * Matched by name as well as by the client tool flag: a chat turn's calls come
 * back from the model with no metadata at all, while an agent run's carry the
 * metadata the harness was given.
 *
 * @param call - The tool call.
 * @return True for default tool calls.
 */
export const isDefaultToolCall = (call: ToolCall): boolean =>
	isDefaultToolName(call.name) || call._meta?.SMSS_CLIENT_TOOL === true;

/**
 * The connector service behind a tool call, when the call is one of the
 * connector tools written into the room's own toolbox.
 *
 * @param call - The tool call.
 * @return The service, or undefined for every other tool.
 */
export const getConnectorToolService = (
	call: ToolCall,
): ConnectorService | undefined =>
	getToolEngineId(call._meta) === ROOM_MCP_ID
		? findConnectorTool(call._meta?.SMSS_FUNCTION_NAME)?.service
		: undefined;

/**
 * Whether a tool call gets the chat tool card (`ChatToolCard`) instead of the
 * generic tool view.
 *
 * @param call - The tool call.
 * @return True for default tool and connector calls.
 */
export const isChatToolCall = (call: ToolCall): boolean =>
	isDefaultToolCall(call) || !!getConnectorToolService(call);
