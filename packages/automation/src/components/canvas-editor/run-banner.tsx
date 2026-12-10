import { Loader2, MessageSquare, X } from "lucide-react";
import type React from "react";
import { Alert, AlertDescription } from "@semoss/ui/alert";
import { Button } from "@semoss/ui/button";
import type { RunStatus } from "../../domain/automation.types";

interface RunBannerProps {
	status: RunStatus;
	aiSummary: string | null;
	generatingAiSummary: boolean;
	onDismiss: () => void;
	containerRef?: React.Ref<HTMLDivElement>;
	/** Shown as an "Ask Assistant to help" action, only on the failed-run banner. */
	onAskAssistant?: () => void;
}

export function RunBanner({
	status,
	aiSummary,
	generatingAiSummary,
	onDismiss,
	containerRef,
	onAskAssistant,
}: RunBannerProps) {
	const isSuccess = status === "SUCCESS";
	const isWaiting = status === "WAITING_FOR_INPUT";

	const summaryText =
		generatingAiSummary && !aiSummary
			? "Summarizing run…"
			: (aiSummary ??
				(isSuccess
					? "Run completed successfully."
					: isWaiting
						? "The agent needs your input before this run can continue."
						: "Run failed."));

	return (
		<Alert
			ref={containerRef}
			variant={
				isSuccess ? "success" : isWaiting ? "warning" : "destructive"
			}
			className="flex items-center justify-between gap-3 text-xs"
		>
			<div className="flex flex-1 items-center gap-2">
				{generatingAiSummary && !aiSummary && (
					<Loader2 className="text-muted-foreground size-3.5 shrink-0 animate-spin" />
				)}
				<AlertDescription
					className={`font-medium ${isSuccess ? "text-success" : isWaiting ? "text-warning" : "text-destructive"}`}
				>
					{summaryText}
				</AlertDescription>
			</div>
			<div className="ml-3 flex shrink-0 items-center gap-1">
				{!isSuccess && !isWaiting && onAskAssistant && (
					<Button
						type="button"
						variant="outline"
						size="xs"
						onClick={onAskAssistant}
					>
						<MessageSquare aria-hidden />
						Ask Assistant to help
					</Button>
				)}
				<Button
					type="button"
					variant="ghost"
					size="icon-xs"
					onClick={onDismiss}
					aria-label="Dismiss"
				>
					<X aria-hidden />
				</Button>
			</div>
		</Alert>
	);
}
