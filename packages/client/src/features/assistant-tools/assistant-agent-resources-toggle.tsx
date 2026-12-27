import { EyeIcon, EyeOffIcon } from "lucide-react";
import { Toggle } from "@semoss/ui/toggle";
import { Tooltip, TooltipContent, TooltipTrigger } from "@semoss/ui/tooltip";

interface AssistantAgentResourcesToggleProps {
	/** The settings list whose agent-provided entries can be hidden. */
	resource: "tools" | "skills";
	/** Whether the agent-provided entries are currently visible. */
	isVisible: boolean;
	/** Updates presentation without changing the agent's resources. */
	onVisibleChange: (isVisible: boolean) => void;
}

/** A compact visibility control shared by the tool and skill settings lists. */
export const AssistantAgentResourcesToggle = ({
	resource,
	isVisible,
	onVisibleChange,
}: AssistantAgentResourcesToggleProps) => (
	<Tooltip disableHoverablePopup={false}>
		<TooltipTrigger
			render={
				<Toggle
					type="button"
					size="sm"
					className="text-muted-foreground shrink-0"
					aria-label={`Hide agent ${resource}`}
					pressed={!isVisible}
					onPressedChange={(isHidden) => onVisibleChange(!isHidden)}
				/>
			}
		>
			{isVisible ? (
				<EyeIcon className="size-3.5" aria-hidden="true" />
			) : (
				<EyeOffIcon className="size-3.5" aria-hidden="true" />
			)}
		</TooltipTrigger>
		<TooltipContent>
			{isVisible ? "Hide" : "Show"} agent {resource}
		</TooltipContent>
	</Tooltip>
);
