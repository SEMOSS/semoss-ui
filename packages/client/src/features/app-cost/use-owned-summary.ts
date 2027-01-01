import { useEffect, useState } from "react";
import type { DayWindow } from "./owned-periods";
import { loadOwnedSummary, type OwnedSummary } from "./owned-summary";

export type OwnedSummaryState =
	| { status: "off" }
	| { status: "loading" }
	| { status: "error"; error: Error }
	| { status: "ready"; summary: OwnedSummary };

/**
 * One window of an app's cost, read from the plugin. A null window reads nothing. A newer
 * window (or a new path) cancels the read before it and shows loading again.
 */
export function useOwnedSummary(
	apiPath: string,
	window: DayWindow | null,
): OwnedSummaryState {
	const [state, setState] = useState<OwnedSummaryState>(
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
		loadOwnedSummary(apiPath, { start, end }, controller.signal)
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
							: new Error("Unable to read this app's cost."),
				});
			});
		return () => controller.abort();
	}, [apiPath, start, end]);

	return state;
}
