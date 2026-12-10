import { CircleAlert, CircleCheck, CircleX, Loader2, X } from "lucide-react";
import { useTranslation } from "@semoss/i18n";
import { Alert, AlertAction, AlertDescription } from "@semoss/ui/alert";
import { Button } from "@semoss/ui/button";
import { formatDurationMs } from "@semoss/utility/date";
import type { RunStatus } from "../../domain/automation.types";

interface RunStatusBannerProps {
	/** The run being reported: the live run while one is going, else the latest finished run. */
	status: RunStatus;
	/** How long the run has been going, or took once it ended. */
	elapsedMs: number;
	/** Hides the banner until the next run changes the status. */
	onDismiss: () => void;
}

/** The Alert variant and icon for each run status. */
const STATUS_PRESENTATION = {
	RUNNING: { variant: "info", Icon: Loader2, spin: true },
	SUCCESS: { variant: "success", Icon: CircleCheck, spin: false },
	FAILED: { variant: "destructive", Icon: CircleX, spin: false },
	WAITING_FOR_INPUT: { variant: "warning", Icon: CircleAlert, spin: false },
	INTERRUPTED: { variant: "warning", Icon: CircleAlert, spin: false },
	CANCELLED: { variant: "warning", Icon: CircleAlert, spin: false },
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
 * A glass Alert above the canvas that shows the run's state and elapsed time. It reads the same
 * run state the Run tab shows, so the canvas owner needs no extra fetch.
 */
export function RunStatusBanner({
	status,
	elapsedMs,
	onDismiss,
}: RunStatusBannerProps) {
	const { t } = useTranslation("agent", {
		keyPrefix: "automation.runBanner",
	});
	const { variant, Icon, spin } = STATUS_PRESENTATION[status];
	const running = status === "RUNNING";

	return (
		<Alert variant={variant} role="status" aria-live="polite">
			<Icon aria-hidden className={spin ? "animate-spin" : undefined} />
			<AlertDescription className="text-foreground font-medium">
				{t(STATUS_LABEL_KEY[status])}
				<span className="text-muted-foreground font-normal tabular-nums">
					{" · "}
					{formatDurationMs(elapsedMs, running ? 0 : 1)}
				</span>
			</AlertDescription>
			{!running && (
				<AlertAction>
					<Button
						type="button"
						variant="ghost"
						size="icon-xs"
						onClick={onDismiss}
						aria-label={t("dismiss")}
					>
						<X aria-hidden />
					</Button>
				</AlertAction>
			)}
		</Alert>
	);
}
