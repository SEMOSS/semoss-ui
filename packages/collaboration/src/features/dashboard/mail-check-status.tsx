import { RefreshCw } from "lucide-react";
import { Button } from "@semoss/ui/button";
import { Tooltip, TooltipContent, TooltipTrigger } from "@semoss/ui/tooltip";
import { cn } from "@semoss/ui/utils";
import { checkTime } from "@/features/collaboration/live/work-refresh-status";
import { useWorkUpdates } from "@/features/collaboration/live/work-updates.context";
import { useDashboard } from "./dashboard.context";

/** When Microsoft 365 was last read, after a button that reads it again; the same line on every hero page. */
export function MailCheckStatus() {
	const { refreshSources } = useDashboard();
	const updates = useWorkUpdates();
	// the same check as the Refresh on Topics: when Microsoft 365 was last read, not when this page re-read
	const check = updates?.lastMailCheck ?? null;
	const isChecking = Boolean(
		updates?.isSyncing || check?.status === "running",
	);
	return (
		// the status text leads and the secondary refresh button ends the row, on the right of the heading
		<div className="flex flex-row-reverse items-center gap-2">
			<Tooltip>
				<TooltipTrigger
					render={
						<Button
							variant="secondary"
							size="icon-sm"
							aria-label="Check for new mail"
							disabled={!updates || isChecking}
							className="text-muted-foreground size-7 pointer-coarse:size-11"
							onClick={() => {
								updates?.syncMail();
								refreshSources();
							}}
						/>
					}
				>
					<RefreshCw
						aria-hidden="true"
						className={cn("size-3.5", isChecking && "animate-spin")}
					/>
				</TooltipTrigger>
				<TooltipContent>Check for new mail</TooltipContent>
			</Tooltip>
			<span>
				{isChecking
					? "Checking…"
					: updates?.syncError || check?.status === "failed"
						? "Last check failed"
						: check?.at
							? `Updated ${checkTime(check.at)}`
							: ""}
			</span>
		</div>
	);
}
