import { MoreHorizontal, PanelBottom, PanelRight, X } from "lucide-react";
import {
	Button,
	DropdownMenu,
	DropdownMenuContent,
	DropdownMenuItem,
	DropdownMenuLabel,
	DropdownMenuSeparator,
	DropdownMenuTrigger,
} from "@semoss/ui/next";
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
			<DropdownMenuTrigger asChild>
				<Button
					type="button"
					variant="ghost"
					size="icon-sm"
					className="shrink-0"
					aria-label="Tool display options"
					onClick={(event) => event.stopPropagation()}
				>
					<MoreHorizontal aria-hidden="true" />
				</Button>
			</DropdownMenuTrigger>
			<DropdownMenuContent align="end">
				{time && (
					<DropdownMenuLabel className="text-muted-foreground text-xs font-normal">
						<time dateTime={createdAt}>{time}</time>
					</DropdownMenuLabel>
				)}
				{!workbenchOnly && (
					<DropdownMenuItem onSelect={() => openInline(toolId)}>
						<PanelBottom aria-hidden="true" />
						Open inline
					</DropdownMenuItem>
				)}
				<DropdownMenuItem onSelect={() => openWorkbench(toolId)}>
					<PanelRight aria-hidden="true" />
					Open in workbench
				</DropdownMenuItem>
				{displayMode !== "hidden" && (
					<>
						<DropdownMenuSeparator />
						<DropdownMenuItem onSelect={() => closeTool(toolId)}>
							<X aria-hidden="true" />
							Close tool
						</DropdownMenuItem>
					</>
				)}
			</DropdownMenuContent>
		</DropdownMenu>
	);
}
