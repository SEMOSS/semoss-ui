import type { AutomationSavedResultReference } from "./automation.types";

/**
 * Row counts per step for a run, read from the retained tabular results the run reports.
 * Only top-level occurrences count (a loop body step repeats per iteration), and a step with no
 * retained table is absent rather than zero, so the canvas never claims a count it does not have.
 */
export function getNodeRowCounts(
	savedResults: AutomationSavedResultReference[] | undefined,
): Record<string, number> {
	const counts: Record<string, number> = {};
	for (const result of savedResults ?? []) {
		if (result.RESULT_KIND !== "TABLE") continue;
		if (typeof result.ROW_COUNT !== "number") continue;
		if (result.PARENT_NODE_ID != null || result.ITERATION_INDEX != null) {
			continue;
		}
		counts[result.NODE_ID] = result.ROW_COUNT;
	}
	return counts;
}
