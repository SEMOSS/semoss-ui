import { useCallback, useEffect, useRef, useState } from "react";
import { useSessionInsight } from "@semoss/sdk/react";
import { getErrorMessage } from "@semoss/utility/error";
import {
	type DatabaseUploadRequest,
	uploadDatabaseTable,
} from "@/api/database-upload";

/** Where a database upload is. */
export type DatabaseUploadStatus = "IDLE" | "RUNNING" | "SUCCESS" | "ERROR";

/** A database upload's progress, and how to start one. */
export interface DatabaseUpload {
	/** Where the upload is. */
	status: DatabaseUploadStatus;
	/** The lines the upload logged, oldest first. */
	logs: string[];
	/** Why the upload failed. Empty unless the status is ERROR, and empty when the failure gave no message. */
	error: string;
	/**
	 * Load an uploaded file into a table, keeping the lines it logs as it
	 * runs. A failure is kept in `error`.
	 *
	 * @returns Whether the rows loaded.
	 */
	start: (request: DatabaseUploadRequest) => Promise<boolean>;
	/** Forget the last upload, so the next one starts with an empty log. */
	reset: () => void;
}

/**
 * Load an uploaded file into a database table through the session's own
 * insight, the one the file was uploaded through, and follow its log.
 * Unmounting stops following the log; the load keeps running on the server.
 *
 * @returns The upload's progress, and how to start one.
 */
export const useDatabaseUpload = (): DatabaseUpload => {
	const { run, runAsync } = useSessionInsight();
	const [status, setStatus] = useState<DatabaseUploadStatus>("IDLE");
	const [logs, setLogs] = useState<string[]>([]);
	const [error, setError] = useState("");
	const controllerRef = useRef<AbortController | null>(null);

	// stop following the log once the component that started it unmounts
	useEffect(() => () => controllerRef.current?.abort(), []);

	const start = useCallback(
		async (request: DatabaseUploadRequest) => {
			controllerRef.current?.abort();
			const controller = new AbortController();
			controllerRef.current = controller;
			setStatus("RUNNING");
			setLogs([]);
			setError("");

			try {
				await uploadDatabaseTable({ run, runAsync }, request, {
					onLines: (lines) =>
						setLogs((previous) => [...previous, ...lines]),
					signal: controller.signal,
				});
			} catch (err) {
				// an upload that was stopped or reset keeps the state set since
				if (!controller.signal.aborted) {
					setError(getErrorMessage(err, ""));
					setStatus("ERROR");
				}
				return false;
			}

			if (!controller.signal.aborted) {
				setStatus("SUCCESS");
			}
			return true;
		},
		[run, runAsync],
	);

	const reset = useCallback(() => {
		controllerRef.current?.abort();
		controllerRef.current = null;
		setStatus("IDLE");
		setLogs([]);
		setError("");
	}, []);

	return { status, logs, error, start, reset };
};
