import type { LearnedChange } from "./learning-api";

/** Where the history of what was learned opens. */
export const LEARNED_PATH = "/brain/memory?view=learned";

/** What a change did, such as "Updated your Weekly status skill". */
export function learnedLabel(change: LearnedChange): string {
	if (change.kind === "memory")
		return change.status === "suggested"
			? "Wants to remember"
			: "Remembered";
	const target = `your ${change.name || "unnamed"} ${change.kind}`;
	if (change.status === "suggested") return `Suggests a change to ${target}`;
	return change.action === "create"
		? `Started ${target}`
		: `Updated ${target}`;
}
