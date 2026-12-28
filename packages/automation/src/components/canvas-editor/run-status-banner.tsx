import {
	CircleAlert,
	CircleCheck,
	CircleX,
	Loader2,
	MessageSquare,
	X,
} from "lucide-react";
import { useTranslation } from "@semoss/i18n";
import { Button } from "@semoss/ui/button";
import { surfaceVariants } from "@semoss/ui/surface";
import { cn } from "@semoss/ui/utils";
import { formatDurationMs } from "@semoss/utility/date";
import type { RunStatus } from "../../domain/automation.types";

interface RunStatusBannerProps {
	/** The run being reported: the live run while one is going, else the latest finished run. */
	status: RunStatus;
	/** How long the run has been going, or took once it ended. */
	elapsedMs: number;
	/** The step the run stopped on, named in the sentence after the status when it is known. */
	stepLabel?: string | null;
	/** Hands the failed run to the Assistant; the action shows only on a failed run. */
	onAskAssistant?: () => void;
	/** Hides the banner until the next run changes the status. */
	onDismiss: () => void;
}

/**
 * The status tint and icon for each run status. The board draws the banner as a `control` pill
 * filled with the status tint (10%, 15% in dark) and the icon in the status colour.
 */
const STATUS_PRESENTATION = {
	RUNNING: {
		tint: "bg-info/10 dark:bg-info/15",
		tone: "text-info",
		Icon: Loader2,
		spin: true,
	},
	SUCCESS: {
		tint: "bg-success/10 dark:bg-success/15",
		tone: "text-success",
		Icon: CircleCheck,
		spin: false,
	},
	FAILED: {
		tint: "bg-destructive/10 dark:bg-destructive/15",
		tone: "text-destructive",
		Icon: CircleX,
		spin: false,
	},
	WAITING_FOR_INPUT: {
		tint: "bg-warning/10 dark:bg-warning/15",
		tone: "text-warning",
		Icon: CircleAlert,
		spin: false,
	},
	INTERRUPTED: {
		tint: "bg-warning/10 dark:bg-warning/15",
		tone: "text-warning",
		Icon: CircleAlert,
		spin: false,
	},
	CANCELLED: {
		tint: "bg-warning/10 dark:bg-warning/15",
		tone: "text-warning",
		Icon: CircleAlert,
		spin: false,
	},
} as const;

/** The i18n key under `automation.runBanner` that names each run status. */
const STATUS_LABEL_KEY = {
	RUNNING: "running",
	SUCCESS: "success",
	FAILED: "failed",
	WAITING_FOR_INPUT: "waiting",
	INTERRUPTED: "stopped",
	CANCELLED: "stopped",
} as const;

/**
 * The board's run pill at the canvas's top-left: the run's state, then the step it stopped on
 * and the elapsed time, and on a failed run an "Ask Assistant to help" action. It reads the same
 * run state the Run tab shows, so the canvas owner needs no extra fetch.
 */
export function RunStatusBanner({
	status,
	elapsedMs,
	stepLabel,
	onAskAssistant,
	onDismiss,
}: RunStatusBannerProps) {
	const { t } = useTranslation("agent", {
		keyPrefix: "automation.runBanner",
	});
	const { tint, tone, Icon, spin } = STATUS_PRESENTATION[status];
	const running = status === "RUNNING";
	const duration = formatDurationMs(elapsedMs, running ? 0 : 1);

	return (
		<div
			role="status"
			aria-live="polite"
			className={cn(
				surfaceVariants({ material: "control" }),
				tint,
				"flex h-10 w-fit max-w-full items-center gap-2.5 rounded-full ps-3.5 pe-1 text-sm",
			)}
		>
			<Icon
				aria-hidden
				className={cn("size-4 shrink-0", tone, spin && "animate-spin")}
			/>
			<span className="shrink-0 font-medium">
				{t(STATUS_LABEL_KEY[status])}
			</span>
			<span className="text-muted-foreground min-w-0 truncate tabular-nums">
				{stepLabel && !running
					? t("stepStopped", { step: stepLabel, duration })
					: `· ${duration}`}
			</span>
			{status === "FAILED" && onAskAssistant && (
				<Button
					type="button"
					variant="secondary"
					onClick={onAskAssistant}
				>
					<MessageSquare data-icon="inline-start" aria-hidden />
					{t("askAssistant")}
				</Button>
			)}
			{!running && (
				<Button
					type="button"
					variant="ghost"
					size="icon"
					onClick={onDismiss}
					aria-label={t("dismiss")}
				>
					<X aria-hidden />
				</Button>
			)}
		</div>
	);
}
