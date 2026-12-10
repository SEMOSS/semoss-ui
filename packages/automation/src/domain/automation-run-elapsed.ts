import type { AutomationRunSummary } from "./automation.types";

/**
 * How long a finished run took, from the timestamps the backend recorded, or `fallbackMs` (the
 * time this session watched it) when the run has no usable start and completion times. The
 * recorded span wins because a session that reconnected mid-run only saw part of it.
 */
export function getFinishedRunElapsedMs(
	run: Pick<AutomationRunSummary, "STARTED_AT" | "COMPLETED_AT"> | null,
	fallbackMs: number,
): number {
	if (!run?.COMPLETED_AT) return fallbackMs;
	const span = Date.parse(run.COMPLETED_AT) - Date.parse(run.STARTED_AT);
	return Number.isFinite(span) && span >= 0 ? span : fallbackMs;
}
