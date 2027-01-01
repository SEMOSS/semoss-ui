import { useEffect, useState } from "react";
import type { DayWindow } from "../app-cost/owned-periods";
import { type CloudSummary, loadCloudSummary } from "./cost-summary";

export type CloudSummaryState =
	| { status: "off" }
	| { status: "loading" }
	| { status: "error"; error: Error }
	| { status: "ready"; summary: CloudSummary };

/**
 * One window of the cloud summary. A null window reads nothing. A newer window (or a new
 * path) cancels the read before it and shows loading again.
 */
export function useCloudSummary(
	apiPath: string,
	window: DayWindow | null,
): CloudSummaryState {
	const [state, setState] = useState<CloudSummaryState>(
		window ? { status: "loading" } : { status: "off" },
	);
	const start = window?.start;
	const end = window?.end;

	useEffect(() => {
		if (start === undefined || end === undefined) {
			setState({ status: "off" });
			return;
		}
		const controller = new AbortController();
		setState({ status: "loading" });
		loadCloudSummary(apiPath, { start, end }, controller.signal)
			.then((summary) => {
				if (!controller.signal.aborted)
					setState({ status: "ready", summary });
			})
			.catch((error: unknown) => {
				if (controller.signal.aborted) return;
				setState({
					status: "error",
					error:
						error instanceof Error
							? error
							: new Error("Unable to read cloud cost."),
				});
			});
		return () => controller.abort();
	}, [apiPath, start, end]);

	return state;
}
