import { CommandIcon } from "lucide-react";
import { Button } from "@semoss/ui/button";
import { Kbd, KbdGroup } from "@semoss/ui/kbd";
import { Tooltip, TooltipContent, TooltipTrigger } from "@semoss/ui/tooltip";
import { cn } from "@semoss/ui/utils";
import { WORKBENCH_STYLES } from "../../constants/workbench.constants";
import { useWorkbench } from "../../hooks";

/** Open the command palette for the nearest workbench from the global navbar. */
export const WorkbenchCommandMenuButton = () => {
	const setCommandOpen = useWorkbench(
		(state) => state.command.actions.setCommandOpen,
	);

	return (
		<Tooltip>
			<TooltipTrigger
				render={
					<Button
						variant="ghost"
						size="icon-sm"
						aria-label="Open command menu"
						onClick={() => setCommandOpen(true)}
						className={cn(
							"text-muted-foreground border border-transparent",
							WORKBENCH_STYLES.chromeButton,
						)}
					/>
				}
			>
				<CommandIcon className={WORKBENCH_STYLES.chromeIcon} />
			</TooltipTrigger>
			<TooltipContent
				side="right"
				className="flex flex-col items-center gap-1"
			>
				Commands
				<div>
					<KbdGroup>
						<Kbd>⌘</Kbd>
						<Kbd>⇧</Kbd>
						<Kbd>P</Kbd>
					</KbdGroup>{" "}
					or <Kbd>F1</Kbd>
				</div>
			</TooltipContent>
		</Tooltip>
	);
};
