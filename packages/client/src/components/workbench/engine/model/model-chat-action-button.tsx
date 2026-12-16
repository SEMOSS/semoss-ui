import type { LucideIcon } from "lucide-react";
import { Button } from "@semoss/ui/button";
import { Tooltip, TooltipContent, TooltipTrigger } from "@semoss/ui/tooltip";

interface ModelChatActionButtonProps {
	/** What the button does, as its accessible name and its tooltip. */
	label: string;
	/** The button's icon. */
	icon: LucideIcon;
	/** Runs the action. */
	onClick: () => void;
	/** Whether the action is unavailable. */
	disabled?: boolean;
}

/**
 * An icon-only action on a model chat message, named in a tooltip.
 *
 * @name ModelChatActionButton
 * @return The action button.
 */
export const ModelChatActionButton = ({
	label,
	icon: Icon,
	onClick,
	disabled,
}: ModelChatActionButtonProps) => (
	<Tooltip>
		<TooltipTrigger
			render={
				<Button
					variant="ghost"
					size="icon-sm"
					aria-label={label}
					disabled={disabled}
					onClick={onClick}
				/>
			}
		>
			<Icon className="size-3.5" aria-hidden />
		</TooltipTrigger>
		<TooltipContent>{label}</TooltipContent>
	</Tooltip>
);
