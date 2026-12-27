import {
	CheckCircle2Icon,
	ChevronDownIcon,
	ChevronRightIcon,
	CircleAlertIcon,
	Loader2Icon,
	OctagonXIcon,
} from "lucide-react";
import { useEffect, useRef, useState } from "react";
import { Code, CodeContainer } from "@semoss/ui/code";
import {
	Collapsible,
	CollapsibleContent,
	CollapsibleTrigger,
} from "@semoss/ui/collapsible";
import { cn } from "@semoss/ui/utils";
import type { BuildTool } from "@/stores/assistant";
import { formatMs, formatToolArgs } from "./assistant-format";
import { AssistantMarkdown } from "./assistant-markdown";
import type { ToolFamily } from "./assistant-tools";
import {
	displayToolName,
	isCompleteStatus,
	isToolActive,
	isToolFailure,
	phaseTitle,
	toolFamily,
} from "./assistant-tools";

interface StatusDotProps {
	/** Tool or phase status (e.g. "COMPLETED", "FAILED", "INPUT_REQUIRED") */
	status: string;

	/** Forces the spinner regardless of status while work is in flight */
	active?: boolean;
}

/**
 * Small status indicator shared by the phase header and tool rows: a spinner
 * while active, a success-colored check on completion, a destructive octagon
 * on failure/cancel, a primary alert icon when input is required, and a
 * neutral dot otherwise. Colors come from the design-system tokens.
 *
 * @name StatusDot
 * @param status - Tool or phase status string.
 * @param active - Forces the spinner while work is in flight.
 * @return The status icon for the given state.
 */
const StatusDot = ({ status, active }: StatusDotProps) => {
	if (active) {
		return (
			<Loader2Icon className="text-muted-foreground size-3.5 animate-spin" />
		);
	}
	if (isCompleteStatus(status)) {
		return <CheckCircle2Icon className="text-success size-3.5" />;
	}
	if (["FAILED", "CANCELLED"].includes(status.toUpperCase())) {
		return <OctagonXIcon className="text-destructive size-3.5" />;
	}
	if (status.toUpperCase() === "INPUT_REQUIRED") {
		return <CircleAlertIcon className="text-primary size-3.5" />;
	}
	return <span className="bg-muted-foreground size-2 rounded-full" />;
};

interface ToolRowProps {
	/** The tool invocation to display */
	tool: BuildTool;
}

/**
 * One tool invocation row: status, name, argument summary, duration, and a
 * collapsible details section with the syntax-highlighted JSON input,
 * markdown output, and any error. Auto-opens when the tool fails or requires
 * input.
 *
 * @name ToolRow
 * @param tool - The tool invocation to display.
 * @return The collapsible tool row.
 */
const ToolRow = ({ tool }: ToolRowProps) => {
	const failure = isToolFailure(tool);
	const active = isToolActive(tool);
	const inputRequired = tool.status.toUpperCase() === "INPUT_REQUIRED";
	const hasDetails = Boolean(tool.arguments || tool.output || tool.error);
	const argsSummary = formatToolArgs(tool.arguments);
	const [open, setOpen] = useState(failure || inputRequired);

	useEffect(() => {
		if (failure || inputRequired) setOpen(true);
	}, [failure, inputRequired]);

	return (
		<Collapsible open={open && hasDetails} onOpenChange={setOpen}>
			<CollapsibleTrigger
				disabled={!hasDetails}
				className={cn(
					"flex w-full items-center gap-2 py-1 text-left text-xs",
					hasDetails && "cursor-pointer",
				)}
			>
				<span className="flex size-4 shrink-0 items-center justify-center">
					<StatusDot status={tool.status} active={active} />
				</span>
				<span className="shrink-0 font-medium">
					{displayToolName(tool)}
				</span>
				<span className="text-muted-foreground min-w-0 flex-1 truncate">
					{argsSummary}
				</span>
				{tool.durationMs != null && tool.durationMs >= 1000 ? (
					<span className="text-muted-foreground shrink-0">
						{formatMs(tool.durationMs)}
					</span>
				) : null}
				{hasDetails ? (
					<ChevronRightIcon
						className={cn(
							"text-muted-foreground size-3.5 shrink-0 transition-transform",
							open && "rotate-90",
						)}
					/>
				) : null}
			</CollapsibleTrigger>
			{hasDetails ? (
				<CollapsibleContent>
					<div className="flex flex-col gap-2 py-1 pl-6">
						{tool.arguments ? (
							<div>
								<p className="text-muted-foreground mb-1 text-xs font-medium">
									Input
								</p>
								<CodeContainer className="bg-muted max-h-64 overflow-x-auto overflow-y-auto rounded-md p-2 font-mono">
									<Code
										code={JSON.stringify(
											tool.arguments,
											null,
											2,
										)}
										language="json"
										className="text-xs"
									/>
								</CodeContainer>
							</div>
						) : null}
						{tool.output ? (
							<div>
								<p className="text-muted-foreground mb-1 text-xs font-medium">
									Output
								</p>
								<div className="max-h-[360px] overflow-y-auto text-xs">
									<AssistantMarkdown>
										{tool.output}
									</AssistantMarkdown>
								</div>
							</div>
						) : null}
						{tool.error ? (
							<p className="text-destructive text-xs">
								{tool.error}
							</p>
						) : null}
					</div>
				</CollapsibleContent>
			) : null}
		</Collapsible>
	);
};

/**
 * The rollup heading for a group of same-family tools ("Reviewed 3 files",
 * "Loaded 1 skill or memory").
 *
 * @name rollupLabel
 * @param family - The family shared by the grouped tools.
 * @param count - How many tools are in the group.
 * @return The rollup heading.
 */
const rollupLabel = (family: ToolFamily, count: number): string => {
	const plural = count !== 1;
	switch (family) {
		case "read":
			return `Reviewed ${count} ${plural ? "files" : "file"}`;
		case "search":
			return `Ran ${count} ${plural ? "searches" : "search"}`;
		case "edit":
			return `Updated ${count} ${plural ? "files" : "file"}`;
		case "verify":
			return `Ran ${count} ${plural ? "checks" : "check"}`;
		case "skill":
			return `Loaded ${count} ${plural ? "skills or memories" : "skill or memory"}`;
		case "plan":
			return "Updated the plan";
		default:
			return `Ran ${count} ${plural ? "actions" : "action"}`;
	}
};

/** A run of consecutive same-family tools within a phase. */
interface ToolGroup {
	/** The family shared by the grouped tools. */
	family: ToolFamily;
	/** The grouped tools, in invocation order. */
	tools: BuildTool[];
}

/**
 * Group a phase's tools into runs of consecutive same-family calls,
 * preserving invocation order.
 *
 * @name groupByFamily
 * @param tools - The phase's tools in invocation order.
 * @return The consecutive same-family groups.
 */
const groupByFamily = (tools: BuildTool[]): ToolGroup[] => {
	const groups: ToolGroup[] = [];
	for (const tool of tools) {
		const family = toolFamily(tool);
		const last = groups[groups.length - 1];
		if (last && last.family === family) {
			last.tools.push(tool);
		} else {
			groups.push({ family, tools: [tool] });
		}
	}
	return groups;
};

interface ToolRollupProps {
	/** The consecutive same-family tools summarized by this rollup */
	group: ToolGroup;
}

/**
 * A collapsed rollup row summarizing consecutive same-family tool calls
 * ("Reviewed 3 files"), expanding to the individual tool rows. Auto-opens
 * while any grouped tool is active, failed, or needs input; collapses again
 * when the group settles unless the user toggled it manually.
 *
 * @name ToolRollup
 * @param group - The consecutive same-family tools summarized by this rollup.
 * @return The collapsible rollup row.
 */
const ToolRollup = ({ group }: ToolRollupProps) => {
	const active = group.tools.some(isToolActive);
	const failure = group.tools.some(isToolFailure);
	const inputRequired = group.tools.some(
		(tool) => tool.status.toUpperCase() === "INPUT_REQUIRED",
	);
	const attention = failure || inputRequired;
	const [open, setOpen] = useState(active || attention);
	const userToggledRef = useRef(false);

	useEffect(() => {
		if (userToggledRef.current) return;
		setOpen(active || attention);
	}, [active, attention]);

	const status = failure
		? "FAILED"
		: inputRequired
			? "INPUT_REQUIRED"
			: active
				? "RUNNING"
				: "COMPLETED";

	return (
		<Collapsible
			open={open}
			onOpenChange={(next) => {
				userToggledRef.current = true;
				setOpen(next);
			}}
			className="bg-muted/50 rounded-lg"
		>
			<CollapsibleTrigger className="flex w-full cursor-pointer items-center gap-2 px-3 py-2 text-left text-xs">
				<StatusDot status={status} active={active} />
				<span className="min-w-0 flex-1 truncate font-medium">
					{rollupLabel(group.family, group.tools.length)}
				</span>
				<ChevronDownIcon
					className={cn(
						"text-muted-foreground size-3.5 shrink-0 transition-transform",
						open && "rotate-180",
					)}
				/>
			</CollapsibleTrigger>
			<CollapsibleContent>
				<div className="flex flex-col gap-1 px-3 pb-2">
					{group.tools.map((tool) => (
						<ToolRow key={tool.id} tool={tool} />
					))}
				</div>
			</CollapsibleContent>
		</Collapsible>
	);
};

interface AssistantToolPhaseProps {
	/** The consecutive tool invocations grouped into this phase */
	tools: BuildTool[];
}

/**
 * Card grouping a consecutive run of tool calls into a titled phase
 * ("Exploring the workspace"). Auto-opens while any tool is active, failed,
 * or needs input; auto-collapses when the phase completes unless the user
 * toggled it manually. Expands to the individual tool rows.
 *
 * @name AssistantToolPhase
 * @param tools - The consecutive tool invocations grouped into this phase.
 * @return The collapsible tool-phase card.
 */
export const AssistantToolPhase = ({ tools }: AssistantToolPhaseProps) => {
	const active = tools.some(isToolActive);
	const failure = tools.some(isToolFailure);
	const inputRequired = tools.some(
		(tool) => tool.status.toUpperCase() === "INPUT_REQUIRED",
	);
	const attention = failure || inputRequired;
	const [open, setOpen] = useState(active || attention);
	const userToggledRef = useRef(false);

	useEffect(() => {
		if (userToggledRef.current) return;
		setOpen(active || attention);
	}, [active, attention]);

	const status = failure
		? "FAILED"
		: inputRequired
			? "INPUT_REQUIRED"
			: active
				? "RUNNING"
				: "COMPLETED";

	return (
		<Collapsible
			open={open}
			onOpenChange={(next) => {
				userToggledRef.current = true;
				setOpen(next);
			}}
			className="border-border bg-card rounded-xl border shadow-xs"
		>
			<CollapsibleTrigger className="flex w-full cursor-pointer items-center gap-2 px-3 py-2.5 text-left text-sm">
				<StatusDot status={status} active={active} />
				<span className="min-w-0 truncate font-semibold">
					{phaseTitle(tools)}
				</span>
				<span className="text-muted-foreground shrink-0 text-xs">
					{tools.length} {tools.length === 1 ? "action" : "actions"}
				</span>
				<ChevronDownIcon
					className={cn(
						"text-muted-foreground ml-auto size-4 shrink-0 transition-transform",
						open && "rotate-180",
					)}
				/>
			</CollapsibleTrigger>
			<CollapsibleContent>
				<div className="border-border flex flex-col gap-1.5 border-t p-2">
					{groupByFamily(tools).map((group, index) => (
						<ToolRollup
							// biome-ignore lint/suspicious/noArrayIndexKey: rollups have no id and can repeat, so the position is part of the key
							key={`${group.family}-${group.tools[0].id}-${index}`}
							group={group}
						/>
					))}
				</div>
			</CollapsibleContent>
		</Collapsible>
	);
};
