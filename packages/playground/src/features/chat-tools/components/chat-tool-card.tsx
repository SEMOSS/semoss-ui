import {
	CheckIcon,
	CircleAlertIcon,
	FolderIcon,
	HourglassIcon,
	LoaderCircleIcon,
	LogInIcon,
	PuzzleIcon,
	XIcon,
} from "lucide-react";
import { observer } from "mobx-react-lite";
import { useState } from "react";
import { useTranslation } from "@semoss/i18n";
import { Button } from "@semoss/ui/button";
import { toast } from "@semoss/ui/toast";
import { Muted, Small } from "@semoss/ui/typography";
import { getErrorMessage } from "@semoss/utility/error";
import { formatJson } from "@semoss/utility/json";
import { ConnectorServiceIcon } from "@/features/connectors/components/connector-service-icon";
import {
	isSignInFailure,
	signInToProvider,
} from "@/features/connectors/connector-sign-in";
import { useConnectProvider } from "@/features/connectors/use-connect-provider";
import { ToolHeader } from "@/features/tool-inspector/tool-header";
import {
	getToolStatusVariant,
	ToolInspector,
} from "@/features/tool-inspector/tool-inspector";
import { decideAgentToolAction } from "@/stores/message/agent-harness";
import type { ToolStore } from "@/stores/tool/tool.store";
import { isAskExecutionMode } from "@/utility/mcp-utils";
import {
	getConnectorToolService,
	isDefaultToolCall,
} from "../tools/chat-tool-kind";
import { FOLDER_TOOL_NAMES } from "../tools/folder-tools";
import { isSkillToolName } from "../tools/skill-tools";
import { readToolResponseDetail } from "../tools/tool-response-detail";

/** Props for {@link ChatToolCard}. */
interface ChatToolCardProps {
	/** The work folder or connector call to show. */
	tool: ToolStore;
	/** `inline` sits in the conversation; `panel` fills a sidebar tab. */
	variant: "inline" | "panel";
}

/**
 * Whether a boolean argument is set. Models sometimes quote booleans.
 *
 * @param value - The raw value.
 * @return True for `true` or `"true"`.
 */
const isSet = (value: unknown): boolean => value === true || value === "true";

/**
 * A saved tool response for display: the details without the model guidance
 * around them, pretty printed when they are JSON.
 *
 * @param response - The saved response.
 * @return Text for display.
 */
const formatResponse = (response: string): string =>
	formatJson(readToolResponseDetail(response));

/**
 * The card for a default tool or connector call: what it does, whether it is
 * waiting, and what it returned.
 *
 * A call that waits for the user shows Allow and Deny. What happens next
 * depends on where the call came from. In chat, default tools run here in the
 * browser and connector calls run through the room's toolbox. In an agent run,
 * folder calls run here and resume the run with their result, while connector
 * calls are approved or rejected for the harness to carry out.
 */
export const ChatToolCard = observer(({ tool, variant }: ChatToolCardProps) => {
	const { t } = useTranslation(["chatTools", "chatConnectors", "tool"]);
	const [decision, setDecision] = useState<"allow" | "deny" | null>(null);

	const room = tool.room;
	const handleSignIn = useConnectProvider(signInToProvider);
	const json = tool.json;
	const args = tool.parameters ?? {};
	const isDefaultTool = isDefaultToolCall(json);
	const isSkillTool = isSkillToolName(json.name);
	const service = isDefaultTool ? undefined : getConnectorToolService(json);
	const isAgentRoom = room.mode === "agent";
	const isAsk = isAskExecutionMode(json._meta?.SMSS_MCP_EXECUTION);
	const isWaiting =
		tool.status === "INITIAL" &&
		isAsk &&
		(isAgentRoom ? !!tool.pendingAction : !!tool.message);

	/**
	 * Run a decision, reporting a failure without leaving the buttons stuck.
	 *
	 * @param kind - Which button was pressed.
	 * @param decide - Carries the decision out.
	 */
	const runDecision = async (
		kind: "allow" | "deny",
		decide: () => Promise<unknown>,
	): Promise<void> => {
		setDecision(kind);
		try {
			await decide();
			if (variant === "inline") {
				tool.closeTool();
			}
		} catch (error) {
			toast.add({
				type: "error",
				title: t("card.decisionError", {
					message: getErrorMessage(error, ""),
				}),
			});
		} finally {
			setDecision(null);
		}
	};

	// default tool calls only come from chat turns: an agent run brings its
	// own tools
	const handleAllow = () =>
		runDecision("allow", () => {
			if (isDefaultTool) {
				return room.chatTools.approveChatTool(tool);
			}
			return isAgentRoom
				? decideAgentToolAction(tool, "submit")
				: room.chatTools.approveConnectorChatTool(tool);
		});

	const handleDeny = () =>
		runDecision("deny", () =>
			isAgentRoom
				? decideAgentToolAction(tool, "reject")
				: room.chatTools.declineChatTool(tool),
		);

	const status = isWaiting
		? {
				label: t("card.status.waiting"),
				icon: <HourglassIcon aria-hidden />,
			}
		: tool.status === "LOADING"
			? {
					label: t("card.status.running"),
					icon: (
						<LoaderCircleIcon
							aria-hidden
							className="animate-spin"
						/>
					),
				}
			: tool.status === "SUCCESS"
				? {
						label: t("card.status.done"),
						icon: <CheckIcon aria-hidden />,
					}
				: tool.status === "ERROR"
					? {
							label: t("card.status.failed"),
							icon: <CircleAlertIcon aria-hidden />,
						}
					: tool.status === "CANCELLED"
						? {
								label: t("card.status.notRun"),
								icon: <XIcon aria-hidden />,
							}
						: {
								label: t("card.status.queued"),
								icon: <HourglassIcon aria-hidden />,
							};

	// a connector call that failed for want of a sign in says so, with the
	// way to sign in right there
	const signInProvider =
		service && tool.status === "ERROR" && isSignInFailure(tool.response)
			? service.provider
			: null;

	const header = (
		<ToolHeader
			icon={
				service ? (
					<ConnectorServiceIcon serviceId={service.id} />
				) : isSkillTool ? (
					<PuzzleIcon aria-hidden />
				) : (
					<FolderIcon aria-hidden />
				)
			}
			title={tool.displayName}
			description={
				service
					? t(`chatConnectors:services.${service.id}.name`)
					: t(isSkillTool ? "card.skills" : "card.roomFiles")
			}
			status={{
				...status,
				variant: getToolStatusVariant(tool.status, isWaiting),
			}}
		/>
	);

	const footer =
		isWaiting || signInProvider ? (
			<div className="flex flex-col gap-3">
				{signInProvider ? (
					<div className="border-warning/40 bg-warning/10 flex flex-wrap items-center gap-2 rounded-md border p-2">
						<LogInIcon
							aria-hidden
							className="text-warning size-4 shrink-0"
						/>
						<Small className="text-foreground min-w-0 flex-1">
							{t("chatConnectors:signIn.toolFailed", {
								account: t(
									`chatConnectors:providers.${signInProvider}.name`,
								),
							})}
						</Small>
						<Button
							size="sm"
							onClick={() => handleSignIn(signInProvider)}
						>
							{t("chatConnectors:signIn.toolAction", {
								account: t(
									`chatConnectors:providers.${signInProvider}.name`,
								),
							})}
						</Button>
					</div>
				) : null}

				{isWaiting ? (
					<div className="flex flex-wrap justify-end gap-2">
						<Button
							variant="destructive"
							disabled={decision !== null}
							onClick={handleDeny}
						>
							{decision === "deny"
								? t("card.denying")
								: t("card.deny")}
						</Button>
						<Button
							disabled={decision !== null}
							onClick={handleAllow}
						>
							{decision === "allow"
								? t("card.allowing")
								: t("card.allow")}
						</Button>
					</div>
				) : null}
			</div>
		) : null;

	const definition = isDefaultTool
		? room.chatTools.chatToolDefinitions.find(
				(item) => item.name === json.name,
			)
		: undefined;
	// what the user is asked to approve, and the warning a recursive delete carries
	const approvalNote = isWaiting ? (
		<>
			<Muted>
				{isSkillTool
					? t("card.skillApproval")
					: isDefaultTool
						? t("card.folderApproval")
						: t("card.connectorApproval")}
			</Muted>
			{json.name === FOLDER_TOOL_NAMES.DELETE && isSet(args.recursive) ? (
				<Small className="text-warning">
					{t("card.deleteRecursive")}
				</Small>
			) : null}
		</>
	) : null;

	const inspector = (
		<ToolInspector
			tool={tool}
			header={header}
			response={tool.response ? formatResponse(tool.response) : ""}
			description={definition?.description}
			inputSchema={definition?.inputSchema}
			variant={variant}
			footer={
				isWaiting || signInProvider ? (
					<div className="flex flex-col gap-3">
						{approvalNote}
						{footer}
					</div>
				) : undefined
			}
		/>
	);

	// The conversation gives the card a fixed height; the dock fills its tab.
	return variant === "inline" ? (
		<div className="h-96 min-w-0">{inspector}</div>
	) : (
		inspector
	);
});
