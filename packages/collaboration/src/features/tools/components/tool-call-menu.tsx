import { MoreHorizontal, PanelBottom, PanelRight, X } from "lucide-react";
import { Button } from "@semoss/ui/button";
import {
	DropdownMenu,
	DropdownMenuContent,
	DropdownMenuGroup,
	DropdownMenuItem,
	DropdownMenuLabel,
	DropdownMenuSeparator,
	DropdownMenuTrigger,
} from "@semoss/ui/dropdown-menu";
import { formatMessageTime } from "@/features/messages/utils/message-metadata";
import { useToolWorkbench } from "../tool-workbench.context";

/** Explicit location actions for a tool message card. */
export function ToolCallMenu({
	toolId,
	createdAt,
	workbenchOnly,
	onOpenChange,
}: {
	toolId: string;
	createdAt?: string;
	workbenchOnly: boolean;
	onOpenChange?: (isOpen: boolean) => void;
}) {
	const { getToolDisplayMode, openInline, openWorkbench, closeTool } =
		useToolWorkbench();
	const displayMode = getToolDisplayMode(toolId);
	const time = formatMessageTime(createdAt, true);

	return (
		<DropdownMenu onOpenChange={onOpenChange}>
			<DropdownMenuTrigger
				render={
					<Button
						type="button"
						variant="secondary"
						size="icon-sm"
						className="shrink-0"
						aria-label="Tool display options"
						onClick={(event) => event.stopPropagation()}
					/>
				}
			>
				<MoreHorizontal aria-hidden="true" />
			</DropdownMenuTrigger>
			<DropdownMenuContent align="end">
				<DropdownMenuGroup>
					{time && (
						<DropdownMenuLabel className="text-muted-foreground text-xs font-normal">
							<time dateTime={createdAt}>{time}</time>
						</DropdownMenuLabel>
					)}
					{!workbenchOnly && (
						<DropdownMenuItem onClick={() => openInline(toolId)}>
							<PanelBottom aria-hidden="true" />
							Open inline
						</DropdownMenuItem>
					)}
					<DropdownMenuItem onClick={() => openWorkbench(toolId)}>
						<PanelRight aria-hidden="true" />
						Open in workbench
					</DropdownMenuItem>
				</DropdownMenuGroup>
				{displayMode !== "hidden" && (
					<>
						<DropdownMenuSeparator />
						<DropdownMenuItem onClick={() => closeTool(toolId)}>
							<X aria-hidden="true" />
							Close tool
						</DropdownMenuItem>
					</>
				)}
			</DropdownMenuContent>
		</DropdownMenu>
	);
}
