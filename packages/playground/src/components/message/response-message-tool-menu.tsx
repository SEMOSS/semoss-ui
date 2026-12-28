import { MoreHorizontalIcon, XCircleIcon } from "lucide-react";
import { useRef, useState } from "react";
import { useTranslation } from "@semoss/i18n";
import { Button } from "@semoss/ui/button";
import {
	DropdownMenu,
	DropdownMenuContent,
	DropdownMenuItem,
	DropdownMenuTrigger,
} from "@semoss/ui/dropdown-menu";
import { toast } from "@semoss/ui/toast";
import { decideAgentToolAction } from "@/stores/message/agent-harness";
import type { ResponseMessageStore } from "@/stores/message/response-message.store";
import type { ToolStore } from "@/stores/tool/tool.store";

interface ResponseMessageToolMenuProps {
	message: ResponseMessageStore;
	tool: ToolStore;
	isFullButton?: boolean;
	label?: string;
	showCancelInMenu: boolean;
}

export const ResponseMessageToolMenu = ({
	message,
	tool,
	isFullButton,
	label,
	showCancelInMenu,
}: ResponseMessageToolMenuProps) => {
	const { t } = useTranslation("tool");
	const cancellingRef = useRef(false);
	const [isCancelling, setIsCancelling] = useState(false);

	return (
		<DropdownMenu>
			{!isFullButton ? (
				<DropdownMenuTrigger
					render={
						<Button
							type="button"
							aria-label={t("activity.actions")}
							size={label ? "sm" : "icon-sm"}
							variant="ghost"
							className="shrink-0 gap-1.5"
							onClick={(e) => e.stopPropagation()}
						/>
					}
				>
					{label && (
						<span className="text-muted-foreground pe-1 text-sm font-normal">
							{label}
						</span>
					)}
					<MoreHorizontalIcon aria-hidden="true" className="size-4" />
				</DropdownMenuTrigger>
			) : (
				<DropdownMenuTrigger
					render={
						<Button
							type="button"
							variant="ghost"
							size="sm"
							aria-label={t("activity.actions")}
							className="h-auto min-h-8 shrink-0 gap-2 self-stretch rounded-s-none rounded-e-lg px-2"
							onClick={(e) => e.stopPropagation()}
						/>
					}
				>
					{label && (
						<span className="text-muted-foreground text-sm">
							{label}
						</span>
					)}
					<MoreHorizontalIcon
						aria-hidden="true"
						className="text-muted-foreground size-4"
					/>
				</DropdownMenuTrigger>
			)}
			<DropdownMenuContent align="end">
				{showCancelInMenu && (
					<DropdownMenuItem
						variant="destructive"
						disabled={isCancelling}
						onClick={async () => {
							if (cancellingRef.current) return;
							cancellingRef.current = true;
							setIsCancelling(true);
							try {
								if (tool.pendingAction)
									await decideAgentToolAction(tool, "reject");
								else
									await message.saveToolExecution(
										tool,
										"",
										"cancelled",
										{},
									);
								tool.closeTool();
							} catch (error) {
								toast.add({
									type: "error",
									title:
										error instanceof Error
											? error.message
											: t("activity.cancelError"),
								});
							} finally {
								cancellingRef.current = false;
								setIsCancelling(false);
							}
						}}
					>
						<XCircleIcon />
						{t("actions.cancel")}
					</DropdownMenuItem>
				)}
			</DropdownMenuContent>
		</DropdownMenu>
	);
};
