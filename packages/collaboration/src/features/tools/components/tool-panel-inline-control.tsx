import { PanelBottom } from "lucide-react";
import { Button } from "@semoss/ui/button";
import { Tooltip, TooltipContent, TooltipTrigger } from "@semoss/ui/tooltip";
import type { WorkbenchPanelProps } from "@semoss/workbench";
import { useWorkbenchPanel, WORKBENCH_STYLES } from "@semoss/workbench";
import { useToolWorkbench } from "../tool-workbench.context";
import type { ToolPanelConfig } from "../types/tool-workbench";
import { isToolWorkbenchOnly } from "../utils/tool-metadata";

/** Move the active workbench tool back into its transcript card. */
export function ToolPanelInlineControl({ id }: WorkbenchPanelProps) {
	const { config } = useWorkbenchPanel<ToolPanelConfig>(id);
	const { openInline, tools } = useToolWorkbench();
	if (!config?.toolId) return null;
	const tool = tools[config.toolId];
	if (tool && isToolWorkbenchOnly(tool)) return null;

	return (
		<Tooltip>
			<TooltipTrigger
				render={
					<Button
						type="button"
						variant="ghost"
						size="icon-sm"
						className={WORKBENCH_STYLES.chromeButton}
						aria-label="Open inline"
						onClick={(event) => {
							event.stopPropagation();
							openInline(config.toolId);
						}}
					/>
				}
			>
				<PanelBottom
					aria-hidden="true"
					className={WORKBENCH_STYLES.chromeIcon}
				/>
			</TooltipTrigger>
			<TooltipContent>Open inline</TooltipContent>
		</Tooltip>
	);
}
