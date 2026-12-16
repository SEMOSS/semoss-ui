import { Wrench } from "lucide-react";
import { useEffect, useMemo, useState } from "react";
import { useToolView } from "@semoss/shared";
import { Badge } from "@semoss/ui/badge";
import { ScrollArea } from "@semoss/ui/scroll-area";
import { Spinner } from "@semoss/ui/spinner";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@semoss/ui/tabs";
import { Textarea } from "@semoss/ui/textarea";
import { H4, Muted, P } from "@semoss/ui/typography";
import { cn } from "@semoss/ui/utils";
import { formatMessageTime } from "@/features/messages/utils/message-metadata";
import { pendingActionToolId } from "@/features/messages/utils/thread-items";
import { RoomEmailApproval } from "@/features/room-email/room-email-approval";
import { getEditorSendId } from "@/features/room-email/room-email-tools";
import { useToolUiUrl } from "../api/use-tool-ui-url";
import { useToolWorkbench } from "../tool-workbench.context";
import { getToolLoadingMessage } from "../utils/tool-metadata";
import { collaborationToolViewUri } from "../views/collaboration-tool-catalog";
import { ComponentToolView } from "../views/component-tool-view";
import { ToolApprovalPanel } from "./tool-approval-panel";
import { ToolUiFrame } from "./tool-ui-frame";
import { ToolUserInput } from "./tool-user-input";

function formatValue(value: unknown): string {
	if (value === undefined || value === null || value === "") return "";
	if (typeof value === "string") {
		try {
			return JSON.stringify(JSON.parse(value) as unknown, null, 2);
		} catch {
			return value;
		}
	}
	try {
		return JSON.stringify(value, null, 2);
	} catch {
		return String(value);
	}
}

function badgeVariant(
	status: string,
): "outline" | "destructive" | "secondary" | "warning" {
	if (status === "FAILED" || status === "REJECTED") return "destructive";
	if (status === "COMPLETED") return "secondary";
	// a call paused for the owner is the one thing here that is waiting on them
	if (status === "INPUT_REQUIRED") return "warning";
	return "outline";
}

/** One call's state is shared by its rich overview and technical detail tabs. */
export function ToolContentBody({ toolId }: { toolId: string }) {
	const { tools, pendingApprovals, toolCreatedAt } = useToolWorkbench();
	const createdAt = toolCreatedAt?.[toolId];
	const timestamp = formatMessageTime(createdAt, true);
	const storedTool = tools[toolId];
	const view = useToolView(
		storedTool ? collaborationToolViewUri(storedTool) : undefined,
	);
	const uiUrl = useToolUiUrl(storedTool);
	const tool = storedTool ? { ...storedTool, uiUrl } : undefined;
	const pendingAction = pendingApprovals.find(
		(action) => pendingActionToolId(action) === toolId,
	);
	const editorSendId = pendingAction
		? getEditorSendId(tool, pendingAction)
		: undefined;
	const inputs = useMemo(
		() => formatValue(tool?.arguments ?? pendingAction?.arguments ?? {}),
		[tool?.arguments, pendingAction?.arguments],
	);
	const output = useMemo(
		() => formatValue(tool?.error ?? tool?.output),
		[tool?.error, tool?.output],
	);
	const toolIsActive =
		tool?.status === "QUEUED" || tool?.status === "RUNNING";
	const [tab, setTab] = useState(
		view || tool?.uiUrl
			? "tool"
			: output || toolIsActive
				? "output"
				: "inputs",
	);

	useEffect(() => {
		if (!view && !tool?.uiUrl && (output || toolIsActive)) setTab("output");
	}, [output, tool?.uiUrl, toolIsActive, view]);

	if (!tool) {
		return (
			<div className="flex size-full items-center justify-center p-3">
				<Muted className="text-xs">
					This tool is no longer available in the conversation.
				</Muted>
			</div>
		);
	}

	return (
		<div className="bg-background flex size-full min-h-0 flex-col overflow-hidden">
			<header className="flex flex-wrap items-start justify-between gap-3.5 border-b p-4">
				{/* a 36px tile in a chart tint, tinted by status once the call needs the owner */}
				<span
					aria-hidden="true"
					className={cn(
						"bg-chart-2/15 text-chart-2 grid size-9 shrink-0 place-items-center rounded-xl",
						tool.status === "INPUT_REQUIRED" &&
							"bg-warning/10 text-warning",
					)}
				>
					<Wrench className="size-4" />
				</span>
				<div className="min-w-0 flex-1">
					<H4 className="text-base break-words">{tool.title}</H4>
					{timestamp && (
						<time
							dateTime={createdAt}
							className="text-muted-foreground mt-1 block text-xs"
						>
							{timestamp}
						</time>
					)}
					{tool.description && !view && (
						<P className="text-muted-foreground mt-1 text-xs">
							{tool.description}
						</P>
					)}
				</div>
				<Badge variant={badgeVariant(tool.status)} className="text-xs">
					{tool.status === "INPUT_REQUIRED"
						? "Ready to send"
						: tool.status.replaceAll("_", " ").toLowerCase()}
				</Badge>
			</header>

			{pendingAction && editorSendId ? (
				<RoomEmailApproval
					action={pendingAction}
					draftId={editorSendId}
				/>
			) : pendingAction?.requiresResponse ? (
				<ToolUserInput
					key={pendingAction.actionId ?? pendingAction.toolId}
					action={pendingAction}
				/>
			) : pendingAction && view ? (
				<div className="min-h-0 flex-1 overflow-auto">
					<ComponentToolView
						key={pendingAction.actionId ?? tool.id}
						tool={tool}
						view={view}
						action={pendingAction}
						fallback={
							<ToolApprovalPanel
								tool={tool}
								action={{ ...pendingAction, uiUrl }}
							/>
						}
					/>
				</div>
			) : pendingAction ? (
				<ToolApprovalPanel
					key={pendingAction.actionId ?? pendingAction.toolId}
					tool={tool}
					action={{ ...pendingAction, uiUrl }}
				/>
			) : (
				<Tabs
					value={tab}
					onValueChange={setTab}
					className="min-h-0 flex-1 gap-0"
				>
					<div className="border-b px-3 py-2">
						<TabsList>
							{(view || tool.uiUrl) && (
								<TabsTrigger value="tool" className="text-xs">
									{view ? "Overview" : "Tool UI"}
								</TabsTrigger>
							)}
							<TabsTrigger value="inputs" className="text-xs">
								Inputs
							</TabsTrigger>
							<TabsTrigger value="output" className="text-xs">
								Output
							</TabsTrigger>
						</TabsList>
					</div>
					{(view || tool.uiUrl) && (
						<TabsContent
							value="tool"
							className="min-h-0 overflow-auto"
						>
							{view ? (
								<ComponentToolView
									key={tool.id}
									tool={tool}
									view={view}
									fallback={
										<div className="space-y-3 p-3">
											<Muted className="text-sm">
												The overview could not be
												loaded. The tool result is
												available below.
											</Muted>
											<Textarea
												readOnly
												aria-label={`${tool.title} result`}
												value={output}
												className="min-h-48 font-mono text-xs"
											/>
										</div>
									}
								/>
							) : tool.uiUrl ? (
								<ToolUiFrame tool={tool} url={tool.uiUrl} />
							) : null}
						</TabsContent>
					)}
					<TabsContent
						value="inputs"
						className="min-h-0 overflow-hidden"
					>
						<ScrollArea className="size-full">
							<div className="p-3">
								<Muted className="text-xs">Parameters</Muted>
								<Textarea
									readOnly
									aria-label={`${tool.title} parameters`}
									className="mt-2 min-h-48 resize-none font-mono text-xs"
									value={inputs || "{}"}
								/>
							</div>
						</ScrollArea>
					</TabsContent>
					<TabsContent
						value="output"
						className="min-h-0 overflow-hidden"
					>
						<ScrollArea className="size-full">
							<div className="p-3">
								<Muted className="text-xs">Result</Muted>
								{output ? (
									<Textarea
										readOnly
										aria-label={`${tool.title} result`}
										className="mt-2 min-h-48 resize-none font-mono text-xs"
										value={output}
									/>
								) : toolIsActive ? (
									<div className="text-muted-foreground mt-4 flex items-center gap-2 text-xs">
										<Spinner
											aria-hidden="true"
											className="size-3.5 motion-reduce:animate-none"
										/>
										{tool.status === "QUEUED"
											? "Waiting to start…"
											: getToolLoadingMessage(tool)}
									</div>
								) : (
									<P className="text-muted-foreground mt-4 text-xs">
										The tool did not return output.
									</P>
								)}
							</div>
						</ScrollArea>
					</TabsContent>
				</Tabs>
			)}
		</div>
	);
}
