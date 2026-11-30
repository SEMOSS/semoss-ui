import { useEffect, useMemo, useRef, useState } from "react";
import { useSessionPixel } from "@semoss/sdk/react";
import { Alert, AlertDescription, Button, P } from "@semoss/ui/next";
import {
	abandonAppChange,
	getAppChangeBuildLog,
	parseAppChanges,
} from "@/api/app-testing";

interface AppTestChangesPanelProps {
	/** App whose chat may use the candidate/test/merge workflow. */
	appId: string;
	/** Recording or replay prevents abandoning an unfinished change. */
	isBusy: boolean;
}

/** Observe automatic app changes and recover retained candidates without exposing workflow settings. */
export const AppTestChangesPanel = ({
	appId,
	isBusy,
}: AppTestChangesPanelProps) => {
	const query = useSessionPixel<unknown>(
		`META | ManageAppTestChanges(project=${JSON.stringify([appId])}, action=["get"]);`,
	);
	const parsed = useMemo(() => {
		if (query.status !== "SUCCESS") return null;
		try {
			return { data: parseAppChanges(appId, query.data), error: "" };
		} catch (failure: unknown) {
			return {
				data: null,
				error:
					failure instanceof Error
						? failure.message
						: "Invalid app change status",
			};
		}
	}, [appId, query.data, query.status]);
	const [previousRead, setPreviousRead] = useState<ReturnType<
		typeof parseAppChanges
	> | null>(null);
	const successfulRead = parsed?.data;
	// The SDK clears query data during refresh. Keep the last validated status visible while a refresh clears query data.
	useEffect(() => {
		if (successfulRead) setPreviousRead(successfulRead);
	}, [successfulRead]);
	const data = successfulRead ?? previousRead;
	const lifetime = useRef<AbortController | null>(null);
	const [operation, setOperation] = useState<"abandon" | "log" | null>(null);
	const [operationError, setOperationError] = useState("");
	const [buildLog, setBuildLog] = useState<string | null>(null);
	const isDisabled =
		isBusy ||
		Boolean(data?.isActive) ||
		operation !== null ||
		query.status === "ERROR" ||
		Boolean(parsed?.error);
	const readError =
		query.status === "ERROR"
			? query.error?.message || "Could not read app change status"
			: parsed?.error;
	useEffect(() => {
		const controller = new AbortController();
		lifetime.current = controller;
		return () => controller.abort();
	}, []);
	useEffect(() => {
		if (!data?.isActive || query.status !== "SUCCESS") return;
		const timer = window.setInterval(() => query.refresh(), 2000);
		return () => window.clearInterval(timer);
	}, [data?.isActive, query.refresh, query.status]);
	const handleOperation = async (
		action: "abandon" | "log",
	): Promise<void> => {
		const signal = lifetime.current?.signal;
		setOperation(action);
		setOperationError("");
		try {
			if (action === "log") {
				const log = await getAppChangeBuildLog(appId);
				if (!signal?.aborted) setBuildLog(log);
			} else {
				await abandonAppChange(appId);
				if (!signal?.aborted) {
					setBuildLog(null);
					query.refresh();
				}
			}
		} catch (failure: unknown) {
			if (!signal?.aborted)
				setOperationError(
					failure instanceof Error
						? failure.message
						: "Could not update the app change",
				);
		} finally {
			if (!signal?.aborted) setOperation(null);
		}
	};
	return (
		<details className="min-w-0 border-b pb-4">
			<summary className="cursor-pointer py-2 font-medium text-sm focus-visible:outline focus-visible:outline-ring">
				App changes
				{data?.change.status ? ` · ${data.change.status}` : ""}
			</summary>
			<div className="mt-3 flex min-w-0 flex-col gap-3">
				<P className="text-muted-foreground text-xs">
					App chat edits a private branch, builds it and runs saved
					regression workflows. Only a passing candidate fast-forwards
					the base branch (master by default). Failed candidates stay
					available for repair in the next chat.
				</P>
				{readError && (
					<Alert variant="destructive">
						<AlertDescription>{readError}</AlertDescription>
					</Alert>
				)}
				{data && !data.change.id && (
					<P className="text-muted-foreground text-sm">
						No app changes yet. App chat uses tested branches from{" "}
						{data.configuration.baseBranch} automatically.
					</P>
				)}
				{data?.change.id && (
					<div className="flex min-w-0 flex-col gap-2">
						<output
							aria-live="polite"
							className="break-words text-sm"
						>
							{data.change.status}:{" "}
							{data.change.reason || data.change.branch}
						</output>
						<P className="break-all text-muted-foreground text-xs">
							Branch: {data.change.branch}
							{data.change.candidateCommit
								? ` · Commit: ${data.change.candidateCommit.slice(0, 10)}`
								: ""}
							{data.change.runId
								? ` · Test run: ${data.change.runId}`
								: ""}
						</P>
						{data.change.summary && (
							<P className="text-sm">
								{data.change.summary.passed ?? 0} passed ·{" "}
								{data.change.summary.failed ?? 0} failed ·{" "}
								{data.change.summary.error ?? 0} errors ·{" "}
								{data.change.summary.skipped ?? 0} skipped
							</P>
						)}
						<div className="flex flex-wrap gap-2">
							<Button
								type="button"
								size="sm"
								variant="outline"
								disabled={isDisabled}
								onClick={() => void handleOperation("log")}
							>
								View build log
							</Button>
							{!["MERGED", "NO_CHANGES", "ABANDONED"].includes(
								data.change.status ?? "",
							) && (
								<Button
									type="button"
									size="sm"
									variant="outline"
									disabled={isDisabled}
									onClick={() =>
										void handleOperation("abandon")
									}
								>
									Abandon pending change
								</Button>
							)}
						</div>
						{buildLog !== null && (
							<section aria-label="Private candidate build log">
								<pre className="max-h-64 overflow-auto whitespace-pre-wrap break-words rounded-md bg-muted p-2 text-xs">
									{buildLog}
								</pre>
							</section>
						)}
					</div>
				)}
				{operationError && (
					<Alert variant="destructive">
						<AlertDescription>{operationError}</AlertDescription>
					</Alert>
				)}
				<Button
					type="button"
					size="sm"
					variant="ghost"
					className="self-start"
					onClick={() => query.refresh()}
				>
					Refresh change status
				</Button>
			</div>
		</details>
	);
};
