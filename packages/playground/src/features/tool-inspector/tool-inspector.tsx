import { toJS } from "mobx";
import { observer } from "mobx-react-lite";
import { type ReactNode, useState } from "react";
import { useTranslation } from "@semoss/i18n";
import { Badge } from "@semoss/ui/badge";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@semoss/ui/tabs";
import type { ToolStore } from "@/stores/tool/tool.store";
import { isAskExecutionMode } from "@/utility/mcp-utils";
import { ToolDataView } from "./tool-data-view";
import { ToolInfo } from "./tool-info";
import { ToolInputValue } from "./tool-input-value";

interface ToolInspectorProps {
	tool: ToolStore;
	header?: ReactNode;
	/** An editable form, only while the call can still be executed. */
	inputContent?: ReactNode;
	footer?: ReactNode;
	description?: string;
	inputSchema?: unknown;
	/** Some tools wrap failures in model guidance that should not be displayed. */
	response?: string;
}

/** Information, input, and output stay independently scrollable in the dock. */
export const ToolInspector = observer(
	({
		tool,
		header,
		inputContent,
		footer,
		description,
		inputSchema,
		response = tool.response,
	}: ToolInspectorProps) => {
		const { t, i18n } = useTranslation("tool");
		const [selectedTab, setSelectedTab] = useState<string | null>(null);
		const [visitedTabs, setVisitedTabs] = useState<string[]>([]);
		const completed = ["SUCCESS", "ERROR", "CANCELLED"].includes(
			tool.status,
		);
		const activeTab = selectedTab ?? (completed ? "output" : "inputs");
		const statusLabel = t(
			`status.${
				{
					SUCCESS: "completed",
					ERROR: "failed",
					CANCELLED: "cancelled",
					LOADING: "running",
					INITIAL: isAskExecutionMode(
						tool.json._meta?.SMSS_MCP_EXECUTION,
					)
						? "waitingForInput"
						: "queued",
				}[tool.status]
			}`,
		);
		const parameters = toJS(tool.parameters ?? {});
		const tabClassName = "min-h-0 min-w-0 flex-1 overflow-hidden";
		const triggerClassName =
			"h-8 flex-none rounded-none border-0 border-b-2 border-transparent px-2.5 text-xs shadow-none hover:text-foreground data-active:border-ring data-active:bg-transparent data-active:shadow-none dark:data-active:border-ring dark:data-active:bg-transparent";
		const isVisited = (tab: string) =>
			activeTab === tab || visitedTabs.includes(tab);

		return (
			<div className="bg-background text-foreground flex h-full min-h-0 w-full min-w-0 flex-col gap-3 overflow-hidden p-3">
				<div className="shrink-0">
					{header ?? (
						<div className="flex min-w-0 items-start gap-2">
							<h2
								className="min-w-0 flex-1 truncate text-sm font-medium"
								title={tool.displayName}
							>
								{tool.displayName}
							</h2>
							<Badge variant="outline" className="shrink-0">
								{statusLabel}
							</Badge>
						</div>
					)}
				</div>
				<Tabs
					dir={i18n.dir()}
					value={activeTab}
					onValueChange={(tab) => {
						setVisitedTabs((visited) => [
							...new Set([...visited, activeTab, tab]),
						]);
						setSelectedTab(tab);
					}}
					className="min-h-0 min-w-0 flex-1 gap-2"
				>
					<TabsList
						className="h-8 shrink-0 justify-start gap-1 rounded-none bg-transparent p-0"
						aria-label={t("inspector.tabsLabel")}
					>
						<TabsTrigger value="info" className={triggerClassName}>
							{t("inspector.info")}
						</TabsTrigger>
						<TabsTrigger
							value="inputs"
							className={triggerClassName}
						>
							{t("inspector.input")}
						</TabsTrigger>
						<TabsTrigger
							value="output"
							className={triggerClassName}
						>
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
									<output className="text-destructive shrink-0 text-sm">
										{statusLabel}
									</output>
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
									<output className="text-muted-foreground p-4 text-center text-sm">
										{t(
											completed
												? "inspector.emptyOutput"
												: tool.status === "LOADING"
													? "inspector.runningOutput"
													: "form.noOutput",
										)}
									</output>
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
		);
	},
);
