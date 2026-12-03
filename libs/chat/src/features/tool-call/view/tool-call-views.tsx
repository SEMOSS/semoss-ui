import { useCallback, useEffect, useRef } from "react";
import { useTranslation } from "@semoss/i18n";
import { isRequestUserInputAction, parseUserInputRequest } from "@semoss/sdk";
import { Env, type MCPToolRequest } from "@semoss/sdk/react";
import { isToolViewUri, useToolView } from "@semoss/shared";
import {
	type AgentUserInputAnswer,
	AgentUserInputCard,
	Skeleton,
	toast,
} from "@semoss/ui/next";
import { getErrorMessage } from "@semoss/utility/error";
import { useStoreSelector } from "@semoss/utility/react/use-store-selector";
import { useChatConfig } from "../../chat-config/chat-config.context";
import type { RoomStore } from "../../room/store/room.store";
import { useRoomSelector } from "../../room/store/use-room-selector";
import { decideAgentToolAction } from "../../room/turns/agent-turn-runner";
import { ToolInspector } from "../inspector/tool-call-inspector";
import type { ToolCallStore } from "../tool-call.store";
import { ChatToolCard } from "./tool-call-card";
import { ComponentToolView } from "./tool-call-component-view";
import { DefaultToolView } from "./tool-call-default-view";
import {
	resolveSystemAppUrl,
	resolveToolFrameUrl,
} from "./tool-call-frame-url";
import { useToolCallAppInfo } from "./use-tool-call-app-info";
import { useToolCallPortalPublished } from "./use-tool-call-portal-published";

/** Stands in for a call the room does not have yet, so the hook runs either way. */
const NO_TOOL = {
	getSnapshot: () => null,
	subscribe: () => () => {},
};

/** What {@link ToolsView} reads from its call. */
interface ToolsViewCall {
	tool: ToolCallStore["json"] | undefined;
	toolResponse: string | undefined;
	toolParameters: ToolCallStore["parameters"] | undefined;
	hasPendingAction: boolean;
}

/** Props for {@link ToolsView}. */
interface ToolsViewProps {
	/** The room the call belongs to. */
	room: RoomStore;

	/** Id of the app (project or engine) that owns the tool, or empty for none. */
	app: string;

	/** Id of the message that made the call. */
	message: string;

	/** Id of the tool call in the room. */
	toolId: string;
}

/**
 * Draws one tool call in the Workspace: its component view, its chat tool card,
 * its app's page in a frame, a request for the user's input, or the default form.
 * The call is read from the room by id, so the view follows it as it changes.
 */
export const ToolsView = ({ room, app, message, toolId }: ToolsViewProps) => {
	const { t } = useTranslation("tool");
	const { platformUrl = "", toolFrameOrigin } = useChatConfig().options;
	const liveTool = useRoomSelector(room, (current) =>
		current.getTool(toolId),
	);
	// the call's own changes, as `useToolCall` reads them, before the room has it
	const { tool, toolResponse, toolParameters, hasPendingAction } =
		useStoreSelector<unknown, ToolsViewCall>(liveTool ?? NO_TOOL, () => ({
			tool: liveTool?.json,
			toolResponse:
				liveTool?.status === "SUCCESS" ? liveTool.response : undefined,
			toolParameters: liveTool?.parameters,
			hasPendingAction: !!liveTool?.pendingAction,
		}));

	const iframeRef = useRef<HTMLIFrameElement>(null);
	const iframeReadyRef = useRef(false);

	const resourceURI = tool?._meta?.SMSS_MCP_UI?.resourceURI;
	// a component:// view is drawn in the page from the call itself
	const toolView = useToolView(resourceURI);

	// A system app or a component:// view is resolved from _meta alone, so
	// neither looks the app up: there may be no project or engine behind it.
	// PROJECT-hosted tools use ProjectInfo, every other engine type (VECTOR,
	// STORAGE, DATABASE, MODEL, FUNCTION, ...) EngineInfo; a missing type is
	// a project.
	const engineType = tool?._meta?.SMSS_ENGINE_TYPE;
	const insightId = useRoomSelector(room, (current) => current.insightId);
	const appInfo = useToolCallAppInfo(
		app && !resolveSystemAppUrl(resourceURI) && !isToolViewUri(resourceURI)
			? app
			: null,
		!engineType || engineType === "PROJECT",
		insightId,
	);

	const route = resolveToolFrameUrl({
		tool,
		app,
		hasComponentView: !!toolView,
		toolResponse,
		appInfo,
		platformUrl,
		module: Env.MODULE,
		toolFrameOrigin,
	});
	// a legacy portal page is framed only once it is known to be published
	const isPublished = useToolCallPortalPublished(
		route.kind === "portal" ? app : null,
	);
	const url =
		route.kind === "frame" || (route.kind === "portal" && isPublished)
			? route.url
			: "";
	const isLoading =
		route.kind === "loading" ||
		(route.kind === "portal" && isPublished === undefined);

	/** Posts the call to the framed app, which waits for it before it draws. */
	const sendToolContext = useCallback(() => {
		const targetOrigin = url
			? new URL(url, window.location.origin).origin
			: window.location.origin;

		iframeRef.current?.contentWindow?.postMessage(
			{
				type: "SMSS_INIT_TOOL",
				tool: {
					type: "MCP",
					message: message || "",
					id: tool?.id || "",
					name: tool?.name || "",
					parameters: toolParameters || {},
					roomId: room.roomId,
					original_name: tool?.original_name || "",
					tool_response: toolResponse,
					executedParameters: toolParameters || {},
					_meta: tool?._meta || {},
				} satisfies MCPToolRequest,
			},
			targetOrigin,
		);
	}, [message, room.roomId, tool, toolParameters, toolResponse, url]);

	/** Marks the frame ready and hands it the call. */
	const handleIframeLoad = (): void => {
		iframeReadyRef.current = true;
		sendToolContext();
	};

	// Re-send the call to a loaded frame whenever it changes.
	useEffect(() => {
		if (iframeReadyRef.current) {
			sendToolContext();
		}
	}, [sendToolContext]);

	if (!tool || !liveTool) {
		return null;
	}

	const defaultView = (
		<DefaultToolView
			room={room}
			app={app}
			message={message}
			tool={liveTool}
		/>
	);
	const card = <ChatToolCard tool={liveTool} variant="panel" />;

	if (route.kind === "component" && toolView) {
		return (
			<ComponentToolView
				tool={liveTool}
				view={toolView}
				variant="panel"
				fallback={route.fallback === "card" ? card : defaultView}
			/>
		);
	}
	if (route.kind === "card") {
		return card;
	}
	if (route.kind === "inspector") {
		return <ToolInspector tool={liveTool} />;
	}

	/**
	 * Hands the user's answers to the paused agent run.
	 *
	 * @param answers - The answers, keyed by question id.
	 */
	const handleSubmitAnswers = async (
		answers: Record<string, AgentUserInputAnswer>,
	): Promise<void> => {
		try {
			await decideAgentToolAction(liveTool, "respond", answers);
		} catch (error) {
			toast.error(getErrorMessage(error, t("view.submitAnswersError")));
		}
	};

	// the default form, or the agent run's request for the user's input
	let form = defaultView;
	if (
		isRequestUserInputAction({ toolName: tool.name, toolMeta: tool._meta })
	) {
		const request = parseUserInputRequest({ toolArgs: tool.arguments });
		form = request ? (
			<div className="p-3">
				<AgentUserInputCard
					request={request}
					disabled={!hasPendingAction}
					onSubmit={handleSubmitAnswers}
				/>
			</div>
		) : (
			<div className="text-destructive p-3 text-sm">
				{t("view.invalidInputRequest")}
			</div>
		);
	}

	return (
		<div className="relative flex h-full w-full flex-col items-center justify-center overflow-hidden">
			{isLoading ? (
				<Skeleton className="h-full w-full" />
			) : url ? (
				<iframe
					className="h-full w-full border-none"
					title={t("view.frameTitle")}
					ref={iframeRef}
					src={url}
					data-tool-call-id={tool.id}
					onLoad={handleIframeLoad}
				/>
			) : (
				form
			)}
		</div>
	);
};
