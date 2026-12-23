import { HammerIcon } from "lucide-react";
import { toJS } from "mobx";
import { observer } from "mobx-react-lite";
import { type ReactNode, useState } from "react";
import { useTranslation } from "@semoss/i18n";
import { Alert, AlertDescription } from "@semoss/ui/alert";
import { Empty, EmptyHeader, EmptyMedia, EmptyTitle } from "@semoss/ui/empty";
import { Spinner } from "@semoss/ui/spinner";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@semoss/ui/tabs";
import type { ToolStore } from "@/stores/tool/tool.store";
import { isAskExecutionMode } from "@/utility/mcp-utils";
import { ToolDataView } from "./tool-data-view";
import { ToolHeader, type ToolHeaderStatus } from "./tool-header";
import { ToolInfo } from "./tool-info";
import { ToolInputValue } from "./tool-input-value";

interface ToolInspectorProps {
	tool: ToolStore;
	/** Replaces the plain name and status header, for a call that has its own icon or source. */
	header?: ReactNode;
	/** An editable form, only while the call can still be executed. */
	inputContent?: ReactNode;
	footer?: ReactNode;
	description?: string;
	inputSchema?: unknown;
	/** Some tools wrap failures in model guidance that should not be displayed. */
	response?: string;
	/**
	 * Where it sits. `panel` fills a dock tab; `inline` sits in the conversation's card, so its
	 * payload frames are the inset `rounded-xl` instead of the framed-tool `rounded-2xl`.
	 */
	variant?: "panel" | "inline";
}

/**
 * A call's state as its status badge: the status tints, so done reads `success`, failed
 * `destructive`, running `info`, waiting `warning`, and queued or not run `secondary`.
 *
 * @param status - The call's status.
 * @param isWaiting - Whether the call is held for the user's input.
 * @return The badge variant.
 */
export const getToolStatusVariant = (
	status: ToolStore["status"],
	isWaiting: boolean,
): ToolHeaderStatus["variant"] => {
	if (status === "SUCCESS") return "success";
	if (status === "ERROR") return "destructive";
	if (status === "LOADING") return "info";
	if (status === "INITIAL" && isWaiting) return "warning";
	return "secondary";
};

/**
 * Information, input, and output as `sm` Tabs under the tool's header. Each stays
 * independently scrollable, in the dock or in the conversation's card.
 */
export const ToolInspector = observer(
	({
		tool,
		header,
		inputContent,
		footer,
		description,
		inputSchema,
		response = tool.response,
		variant = "panel",
	}: ToolInspectorProps) => {
		const { t, i18n } = useTranslation("tool");
		const [selectedTab, setSelectedTab] = useState<string | null>(null);
		const [visitedTabs, setVisitedTabs] = useState<string[]>([]);
		const completed = ["SUCCESS", "ERROR", "CANCELLED"].includes(
			tool.status,
		);
		const activeTab = selectedTab ?? (completed ? "output" : "inputs");
		const isWaiting =
			tool.status === "INITIAL" &&
			isAskExecutionMode(tool.json._meta?.SMSS_MCP_EXECUTION);
		const statusLabel = t(
			`status.${
				{
					SUCCESS: "completed",
					ERROR: "failed",
					CANCELLED: "cancelled",
					LOADING: "running",
					INITIAL: isWaiting ? "waitingForInput" : "queued",
				}[tool.status]
			}`,
		);
		const parameters = toJS(tool.parameters ?? {});
		const tabClassName = "min-h-0 min-w-0 flex-1 overflow-hidden";
		const isVisited = (tab: string) =>
			activeTab === tab || visitedTabs.includes(tab);
		const emptyOutputKey = completed
			? "inspector.emptyOutput"
			: tool.status === "LOADING"
				? "inspector.runningOutput"
				: "form.noOutput";

		return (
			<div
				data-variant={variant}
				className="group/inspector text-foreground @container flex h-full min-h-0 w-full min-w-0 flex-col overflow-hidden"
			>
				<div className="shrink-0">
					{header ?? (
						<ToolHeader
							icon={<HammerIcon aria-hidden />}
							title={tool.displayName}
							status={{
								label: statusLabel,
								variant: getToolStatusVariant(
									tool.status,
									isWaiting,
								),
							}}
						/>
					)}
				</div>
				<div className="flex min-h-0 min-w-0 flex-1 flex-col gap-3 px-3 pb-3">
					<Tabs
						dir={i18n.dir()}
						value={activeTab}
						onValueChange={(tab) => {
							setVisitedTabs((visited) => [
								...new Set([...visited, activeTab, tab]),
							]);
							setSelectedTab(tab);
						}}
						className="min-h-0 min-w-0 flex-1 gap-3"
					>
						<TabsList
							size="sm"
							className="shrink-0"
							aria-label={t("inspector.tabsLabel")}
						>
							<TabsTrigger value="info">
								{t("inspector.info")}
							</TabsTrigger>
							<TabsTrigger value="inputs">
								{t("inspector.input")}
							</TabsTrigger>
							<TabsTrigger value="output">
								{t("tabs.output")}
							</TabsTrigger>
						</TabsList>
						<TabsContent
							value="info"
							keepMounted
							className={tabClassName}
						>
							{isVisited("info") && (
								<ToolInfo
									tool={tool}
									description={description}
									inputSchema={inputSchema}
								/>
							)}
						</TabsContent>
						<TabsContent
							value="inputs"
							keepMounted
							className={tabClassName}
						>
							{isVisited("inputs") &&
								(inputContent ?? (
									<ToolDataView
										value={parameters}
										prettyContent={
											<ToolInputValue
												value={parameters}
												schema={inputSchema}
											/>
										}
										label={`${tool.displayName} — ${t("inspector.input")}`}
									/>
								))}
						</TabsContent>
						<TabsContent
							value="output"
							keepMounted
							className={tabClassName}
						>
							{isVisited("output") && (
								<div className="flex h-full min-h-0 flex-col gap-2">
									{(tool.status === "ERROR" ||
										tool.status === "CANCELLED") && (
										<Alert
											variant={
												tool.status === "ERROR"
													? "destructive"
													: "default"
											}
											className="shrink-0"
										>
											<AlertDescription>
												{statusLabel}
											</AlertDescription>
										</Alert>
									)}
									{completed && response !== "" ? (
										<div className="min-h-0 flex-1">
											<ToolDataView
												value={response}
												parseResponse
												label={`${tool.displayName} — ${t("tabs.output")}`}
											/>
										</div>
									) : (
										<Empty className="min-h-0 flex-1">
											<EmptyHeader>
												{tool.status === "LOADING" && (
													<EmptyMedia variant="icon">
														<Spinner aria-hidden />
													</EmptyMedia>
												)}
												<EmptyTitle>
													{t(emptyOutputKey)}
												</EmptyTitle>
											</EmptyHeader>
										</Empty>
									)}
								</div>
							)}
						</TabsContent>
					</Tabs>
					{footer && (
						<div className="max-h-[40%] shrink-0 overflow-auto border-t pt-3">
							{footer}
						</div>
					)}
				</div>
			</div>
		);
	},
);
