import { EXECUTIVE_EMAIL_ROUTINE_PIXEL } from "./api/executive-email-routine";

/** The prebuilt routines every owner can turn on, in list order. */
export const SYSTEM_ROUTINES = [
	{
		id: "inbox-daily-brief",
		name: "Inbox daily brief agent",
		pixel: "WorkGetInboxRoutine();",
	},
	{
		id: "executive-email-assistant",
		name: "Executive Email Assistant",
		pixel: EXECUTIVE_EMAIL_ROUTINE_PIXEL,
	},
] as const;

/** Stable identifiers for system routine bookmarks and runs. */
export type SystemRoutineId = (typeof SYSTEM_ROUTINES)[number]["id"];

/** The system routine with this id, or undefined for an owner's own routine. */
export function findSystemRoutine(id: string | null) {
	return SYSTEM_ROUTINES.find((routine) => routine.id === id);
}
