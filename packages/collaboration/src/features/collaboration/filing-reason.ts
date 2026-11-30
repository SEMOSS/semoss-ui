import type { FilingReason, Topic } from "./state/collaboration.types";

// the server's "Something else" choice
const SOMETHING_ELSE = "other";

/** One plain line for why a thread sits under a topic. */
export function filingReasonText(
	reason: FilingReason | undefined,
	topics: Topic[],
): string {
	if (!reason) return "";
	const parts: string[] = [];
	if (reason.score !== undefined)
		parts.push(`Model confidence ${reason.score}%`);
	if (reason.other) {
		const name =
			reason.other.topicId === SOMETHING_ELSE
				? "Something else"
				: topics.find((topic) => topic.id === reason.other?.topicId)
						?.short;
		if (name) parts.push(`next best: ${name} ${reason.other.score}%`);
	}
	if (reason.held)
		parts.push(
			"Held for your OK: no topic person was on the thread when it was sorted",
		);
	if (reason.folder) parts.push("From your Outlook folder");
	if (reason.vip) parts.push("A VIP for this topic is on it");
	if (reason.people.length)
		parts.push(
			`On the thread and in this topic: ${reason.people.join("; ")}`,
		);
	return parts.join(" \u00b7 ");
}
