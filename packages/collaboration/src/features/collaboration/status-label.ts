import type { Topic } from "./state/collaboration.types";

// what the owner reads for each stored status; dormant is the system's quiet state after 30 days
const LABELS: Record<Topic["status"], string> = {
	active: "Active",
	dormant: "Quiet",
	archived: "Archived",
	suggested: "Suggested",
};

export function statusLabel(status: Topic["status"]): string {
	return LABELS[status];
}
