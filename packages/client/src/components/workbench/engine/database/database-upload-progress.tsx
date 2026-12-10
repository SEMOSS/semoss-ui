import { AlertCircleIcon } from "lucide-react";
import { useEffect, useRef } from "react";
import { useTranslation } from "@semoss/i18n";
import { Alert, AlertDescription, AlertTitle } from "@semoss/ui/alert";
import { Spinner } from "@semoss/ui/spinner";
import { Muted } from "@semoss/ui/typography";
import type { DatabaseUploadMode } from "./database-upload-target";

/** Props for {@link DatabaseUploadProgress}. */
export interface DatabaseUploadProgressProps {
	/** What the upload does to its table, which words the status line. */
	mode: DatabaseUploadMode;
	/** The table being loaded, named as the backend names it. */
	table: string;
	/** The lines the upload logged, oldest first. */
	logs: string[];
	/** Whether the upload failed, which shows the failure in place of the status line. */
	failed: boolean;
	/** Why the upload failed. Empty while it runs, or when the failure gave no message. */
	error: string;
}

/**
 * The upload dialog's view while rows load into a table: what is happening,
 * or why it failed, above the lines ToDatabase logs as it works.
 */
export const DatabaseUploadProgress = ({
	mode,
	table,
	logs,
	failed,
	error,
}: DatabaseUploadProgressProps) => {
	const { t } = useTranslation("databaseWorkbench");
	const logRef = useRef<HTMLDivElement>(null);

	// keep the newest line in view as lines arrive
	useEffect(() => {
		const log = logRef.current;
		if (log && logs.length > 0) {
			log.scrollTop = log.scrollHeight;
		}
	}, [logs]);

	return (
		<div
			className="flex flex-col gap-3"
			data-testid="database-upload--progress"
		>
			{failed ? (
				<Alert variant="destructive">
					<AlertCircleIcon />
					<AlertTitle>{t("upload.progress.failed")}</AlertTitle>
					<AlertDescription>
						{error || t("upload.progress.failedDescription")}
					</AlertDescription>
				</Alert>
			) : (
				<div role="status" className="flex items-center gap-2 text-sm">
					<Spinner className="size-4" />
					<span>{t(`upload.progress.${mode}`, { table })}</span>
				</div>
			)}

			<div
				ref={logRef}
				role="log"
				aria-label={t("upload.progress.log")}
				className="border-border bg-muted h-64 overflow-y-auto rounded-md border p-2 font-mono text-xs"
				data-testid="database-upload--log"
			>
				{logs.length === 0 ? (
					<Muted className="text-xs">
						{failed
							? t("upload.progress.noLines")
							: t("upload.progress.waiting")}
					</Muted>
				) : (
					<pre className="font-mono break-words whitespace-pre-wrap">
						{logs.join("\n")}
					</pre>
				)}
			</div>
		</div>
	);
};
