import {
	MonitorXIcon,
	PanelRightIcon,
	TvMinimalIcon,
	XIcon,
} from "lucide-react";
import { observer } from "mobx-react-lite";
import { useTranslation } from "@semoss/i18n";
import { Button } from "@semoss/ui/button";
import { Separator } from "@semoss/ui/separator";
import { Tooltip, TooltipContent, TooltipTrigger } from "@semoss/ui/tooltip";
import type { ResponseMessageStore, RoomStore, ToolStore } from "@/stores";
import { getToolAppId } from "@/utility/mcp-utils";
import { ToolsView } from "../mcp";

interface RoomInlineToolProps {
	/** Room to render */
	room: RoomStore;

	/** Message to render */
	message: ResponseMessageStore;

	/** Tool to render */
	tool: ToolStore;
}

export const RoomInlineTool: React.FC<RoomInlineToolProps> = observer(
	({ room, message, tool }) => {
		const { t } = useTranslation("room");

		return (
			<div className="relative h-[60vh] w-full overflow-hidden">
				{/* Backdrop for maximized state */}
				<div
					className={`bg-scrim fixed inset-0 z-50 transition-opacity duration-200 ${
						tool.isExpanded
							? "pointer-events-auto opacity-100"
							: "pointer-events-none hidden opacity-0"
					}`}
				/>

				<div
					className={`border-border bg-control flex flex-col overflow-hidden rounded-lg border shadow-sm transition-all duration-200 ease-in-out ${tool.isExpanded ? "fixed inset-4 z-50" : "h-full w-full"}`}
				>
					{tool.isExpanded && (
						<div className="border-b-input flex h-12.5 w-full flex-row items-center justify-end gap-1.5 overflow-hidden border-b pe-2">
							<Tooltip>
								<TooltipTrigger
									render={
										<Button
											type="button"
											size="icon-sm"
											variant="ghost"
											onClick={(e) => {
												e.stopPropagation();

												// turn off maximized state
												tool.setIsExpanded(false);

												// open the tool
												tool.openTool("sidebar");
											}}
										/>
									}
								>
									<PanelRightIcon className="rtl:-scale-x-100" />
								</TooltipTrigger>
								<TooltipContent>
									{t("inlineTool.openInSidebar")}
								</TooltipContent>
							</Tooltip>
							<Tooltip>
								<TooltipTrigger
									render={
										<Button
											variant="ghost"
											size="icon-sm"
											onClick={() => {
												tool.setIsExpanded(
													!tool.isExpanded,
												);
											}}
										/>
									}
								>
									{tool.isExpanded ? (
										<MonitorXIcon />
									) : (
										<TvMinimalIcon />
									)}
								</TooltipTrigger>
								<TooltipContent>
									{tool.isExpanded
										? t("inlineTool.minimize")
										: t("inlineTool.maximize")}
								</TooltipContent>
							</Tooltip>
							<Separator
								orientation="vertical"
								style={{ height: "17px" }}
							/>

							<Tooltip>
								<TooltipTrigger
									render={
										<Button
											variant="ghost"
											size="icon-sm"
											onClick={() => {
												// close the tool (also resets isExpanded via store)
												tool.closeTool();
											}}
										/>
									}
								>
									<XIcon />
								</TooltipTrigger>
								<TooltipContent>
									{t("inlineTool.close")}
								</TooltipContent>
							</Tooltip>
						</div>
					)}
					<div className="w-full flex-1 overflow-hidden">
						<ToolsView
							room={room}
							app={getToolAppId(tool.json._meta)}
							message={message.id}
							toolId={tool.json.id}
						/>
					</div>
				</div>
			</div>
		);
	},
);
