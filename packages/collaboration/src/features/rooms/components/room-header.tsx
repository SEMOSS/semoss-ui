import { PanelRightClose, PanelRightOpen } from "lucide-react";
import { type ReactNode, useContext, useId } from "react";
import { createPortal } from "react-dom";
import { Button } from "@semoss/ui/button";
import { Popover, PopoverContent, PopoverTrigger } from "@semoss/ui/popover";
import { Tooltip, TooltipContent, TooltipTrigger } from "@semoss/ui/tooltip";
import { H2, P } from "@semoss/ui/typography";
import { AgentAvatar } from "@/components/common/agent-avatar";
import type { AgentConfiguration } from "@/features/agents/types/agent";
import { CollaborationHeaderContext } from "@/features/collaboration/components/collaboration-header.context";

interface RoomHeaderProps {
	/** The agent assigned to this conversation. */
	agent: AgentConfiguration;
	/** The agent's image, such as a Digital Twin's own; its initials show without one. */
	agentImage?: string;
	/** The conversation title, available in full from its details popover. */
	title: string;
	/** Who the chat is with, drawn under its title; left out, the title stands alone. */
	agentLine?: ReactNode;
	/** That line in full and what the agent can reach, in the title's details; left out, they name it as an AI agent. */
	agentDetails?: ReactNode;
	isToolWorkbenchOpen: boolean;
	showToolWorkbench?: boolean;
	/** Stable focus destination for an automatically opened room workbench. */
	workbenchTriggerId?: string;
	onToggleToolWorkbench: () => void;
	/** Contextual thread actions retain their owning workflows. */
	actions?: ReactNode;
	/** The chat's topic chips. */
	topics?: ReactNode;
}

/** Compose room identity and actions into the shell without moving their state. */
export function RoomHeader({
	agent,
	agentImage,
	title,
	agentLine,
	agentDetails,
	isToolWorkbenchOpen,
	showToolWorkbench = true,
	workbenchTriggerId,
	onToggleToolWorkbench,
	actions,
	topics,
}: RoomHeaderProps) {
	const detailsLabelId = useId();
	const titleId = useId();
	const agentLineId = useId();
	const headerControls = useContext(CollaborationHeaderContext);
	const conversationTitle = title.trim() || "Untitled conversation";
	const toolWorkbenchLabel = isToolWorkbenchOpen
		? "Close workbench"
		: "Open workbench";
	const controls = (
		<>
			<Popover>
				{/* the start of the title button's name: what it opens. Hidden, so it is never read on its own */}
				<span id={detailsLabelId} hidden>
					Conversation details:
				</span>
				{/* the heading is the conversation's title alone, not the whole name of the button it holds */}
				<H2
					className="min-w-0 flex-1 text-sm font-medium"
					aria-labelledby={titleId}
				>
					<PopoverTrigger
						render={
							<Button
								type="button"
								variant="ghost"
								className="h-11 w-full min-w-0 justify-start gap-3 px-1 text-left"
								// named by what it opens, then by everything it shows: the title and the line under it
								aria-labelledby={
									agentLine
										? `${detailsLabelId} ${titleId} ${agentLineId}`
										: `${detailsLabelId} ${titleId}`
								}
							/>
						}
					>
						{/* the board's line: the title, then the agent's 24px mark and who the chat is with */}
						<span id={titleId} className="truncate">
							{conversationTitle}
						</span>
						<span className="text-muted-foreground flex min-w-0 shrink items-center gap-1.5 text-xs">
							<AgentAvatar
								agent={{ name: agent.name, avatar: agentImage }}
								size="xs"
								// the twin's category tint: chart-5 at 15%
								className="bg-chart-5/15 text-chart-5 border-transparent"
							/>
							{agentLine && (
								<span id={agentLineId} className="truncate">
									{agentLine}
								</span>
							)}
						</span>
					</PopoverTrigger>
				</H2>
				<PopoverContent
					align="start"
					aria-label="Conversation details"
					className="space-y-2 motion-reduce:animate-none"
				>
					<P className="text-sm font-medium break-words">
						{conversationTitle}
					</P>
					{agentDetails ?? (
						<P className="text-muted-foreground text-sm break-words">
							{agent.name} · AI agent
						</P>
					)}
				</PopoverContent>
			</Popover>
			{topics}
			<div className="flex shrink-0 items-center gap-1">
				{actions}
				{showToolWorkbench && (
					<Tooltip>
						<TooltipTrigger
							render={
								<Button
									id={workbenchTriggerId}
									type="button"
									variant="ghost"
									size="icon-sm"
									className="text-muted-foreground shrink-0 pointer-coarse:size-11"
									aria-label={toolWorkbenchLabel}
									aria-expanded={isToolWorkbenchOpen}
									onClick={onToggleToolWorkbench}
								/>
							}
						>
							{isToolWorkbenchOpen ? (
								<PanelRightClose aria-hidden="true" />
							) : (
								<PanelRightOpen aria-hidden="true" />
							)}
						</TooltipTrigger>
						<TooltipContent>{toolWorkbenchLabel}</TooltipContent>
					</Tooltip>
				)}
			</div>
		</>
	);
	if (headerControls) return createPortal(controls, headerControls);
	if (headerControls === null) return null;
	return (
		<header className="flex h-13 shrink-0 items-center gap-2 px-3 @sm/conversation:px-4">
			{controls}
		</header>
	);
}
