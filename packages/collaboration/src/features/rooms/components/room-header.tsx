import { PanelRightClose, PanelRightOpen } from "lucide-react";
import { type ReactNode, useContext } from "react";
import { createPortal } from "react-dom";
import { Button } from "@semoss/ui/button";
import { Tooltip, TooltipContent, TooltipTrigger } from "@semoss/ui/tooltip";
import { H2 } from "@semoss/ui/typography";
import { AgentAvatar } from "@/components/common/agent-avatar";
import type { AgentConfiguration } from "@/features/agents/types/agent";
import { CollaborationHeaderContext } from "@/features/collaboration/components/collaboration-header.context";

interface RoomHeaderProps {
	/** The agent assigned to this conversation. */
	agent: AgentConfiguration;
	/** The agent's image, such as a Digital Twin's own; its initials show without one. */
	agentImage?: string;
	/** The conversation title. */
	title: string;
	/** Who the chat is with, drawn under its title; left out, the title stands alone. */
	agentLine?: ReactNode;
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
	isToolWorkbenchOpen,
	showToolWorkbench = true,
	workbenchTriggerId,
	onToggleToolWorkbench,
	actions,
	topics,
}: RoomHeaderProps) {
	const headerControls = useContext(CollaborationHeaderContext);
	const conversationTitle = title.trim() || "Untitled conversation";
	const toolWorkbenchLabel = isToolWorkbenchOpen
		? "Close workbench"
		: "Open workbench";
	const controls = (
		<>
			{/* the board's line: the title, then the agent's 24px mark and who the chat is with */}
			<H2 className="flex h-11 min-w-0 flex-1 items-center gap-3 px-1 text-sm font-medium">
				<span className="truncate">{conversationTitle}</span>
				<span className="text-muted-foreground flex min-w-0 shrink items-center gap-1.5 text-xs">
					<AgentAvatar
						agent={{ name: agent.name, avatar: agentImage }}
						size="xs"
						// the twin's category tint: chart-5 at 15%
						className="bg-chart-5/15 text-chart-5 border-transparent"
					/>
					{agentLine && <span className="truncate">{agentLine}</span>}
				</span>
			</H2>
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
