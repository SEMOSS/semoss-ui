import { BracesIcon, PanelBottomIcon } from "lucide-react";
import { useTranslation } from "@semoss/i18n";
import {
	Button,
	Tooltip,
	TooltipContent,
	TooltipTrigger,
} from "@semoss/ui/next";
import type { WorkbenchPanelProps } from "@semoss/workbench";
import { useWorkbenchPanel, WORKBENCH_STYLES } from "@semoss/workbench";
import { useRoom } from "../room/room.context";
import { useRoomSelector } from "../room/use-room-selector";
import type { RoomToolParams } from "./tool-call-panel.types";

/**
 * The tool tab's controls: switch between the tool's view and the call's
 * details, and move the tool out of the Workspace and into the conversation.
 *
 * The one piece of the Workspace's tab chrome that is genuinely per-panel: it acts on the tool the front tab is showing, so it registers as
 * that panel's control rather than sitting beside the container-level actions.
 * A server tool's view already is its details, so it has no switch.
 */
export const RoomToolControls = ({ id }: WorkbenchPanelProps) => {
	const { config, setConfig } = useWorkbenchPanel<RoomToolParams>(id);
	const { t } = useTranslation("sidebar");
	const room = useRoom();
	const toolId = config?.toolId;
	const tool = useRoomSelector(room, (current) =>
		toolId ? current.getTool(toolId) : null,
	);

	if (!tool) {
		return null;
	}

	const showsDetails = config.showsDetails === true;

	return (
		<>
			{!tool.json.server_tool && (
				<Tooltip>
					<TooltipTrigger asChild>
						<Button
							type="button"
							size="icon-sm"
							variant="ghost"
							className={WORKBENCH_STYLES.chromeButton}
							aria-label={t("actions.showDetails")}
							aria-pressed={showsDetails}
							onClick={(event) => {
								// keep the click from selecting the tab it sits on
								event.stopPropagation();
								setConfig({ showsDetails: !showsDetails });
							}}
						>
							<BracesIcon
								aria-hidden
								className={WORKBENCH_STYLES.chromeIcon}
							/>
						</Button>
					</TooltipTrigger>
					<TooltipContent>{t("actions.showDetails")}</TooltipContent>
				</Tooltip>
			)}
			<Tooltip>
				<TooltipTrigger asChild>
					<Button
						type="button"
						size="icon-sm"
						variant="ghost"
						className={WORKBENCH_STYLES.chromeButton}
						aria-label={t("actions.openInline")}
						onClick={(event) => {
							// keep the click from selecting the tab it sits on
							event.stopPropagation();
							tool.openTool("inline");
						}}
					>
						<PanelBottomIcon
							aria-hidden
							className={WORKBENCH_STYLES.chromeIcon}
						/>
					</Button>
				</TooltipTrigger>
				<TooltipContent>{t("actions.openInline")}</TooltipContent>
			</Tooltip>
		</>
	);
};
