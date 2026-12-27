import { z } from "@semoss/ui/form";
import { callPixel, type InsightActions, pixel } from "@/lib/pixel";
import {
	CUSTOM_ROUTINE_DELIVERIES,
	customRoutineSchema,
} from "../custom-routine-schema";
import { routineDaySchema } from "../routine-schema";

/** A person as the server names them: never the id without its login type. */
export interface RoutineSharePerson {
	userId: string;
	userType: string;
}

const routineSharesSchema = z.object({
	// one answer for the routine, for everyone it is shared with
	documents: z.boolean(),
	documentNames: z.array(z.string()),
	people: z.array(
		z.object({
			userId: z.string().min(1),
			userType: z.string().min(1),
			name: z.string(),
			email: z.string().nullish().default(null),
			sharedAt: z.string().nullish().default(null),
		}),
	),
});

const sharedRoutineSchema = z.object({
	shareId: z.string().min(1),
	sharedBy: z.string(),
	name: z.string(),
	prompt: z.string(),
	days: z.array(routineDaySchema),
	time: z.string(),
	delivery: z.enum(CUSTOM_ROUTINE_DELIVERIES),
	documents: z.boolean(),
	// how many of its skills, tools and agent this person cannot use; never which
	leftOut: z.number(),
	sharedAt: z.string().nullish().default(null),
	addedAt: z.string().nullish().default(null),
});

const addedRoutineSchema = z.object({
	routine: customRoutineSchema,
	leftOut: z.number(),
	documents: z.array(z.string()),
	// the routine was saved and its documents were not
	documentsError: z.boolean(),
});

/** Who one of the owner's routines is shared with, and whether its reference documents go along. */
export type RoutineShares = z.infer<typeof routineSharesSchema>;
/** A routine someone shared with the person, as it is now, until they add or remove it. */
export type SharedRoutine = z.infer<typeof sharedRoutineSchema>;
/** The person's own routine made from a shared one, and what did not come along. */
export type AddedRoutine = z.infer<typeof addedRoutineSchema>;

/** The people one of the owner's routines is shared with, oldest first. */
export function listRoutineShares(
	actions: InsightActions,
	routineId: string,
): Promise<RoutineShares> {
	return callPixel(
		actions,
		pixel("WorkListCustomRoutineShares", { routineId }),
		routineSharesSchema,
	);
}

/**
 * Share one of the owner's routines with more people, set whether its reference documents go
 * along, or both. Left out, `documents` keeps what is set; it holds for everyone the routine is
 * shared with.
 */
export function shareRoutine(
	actions: InsightActions,
	routineId: string,
	change: { users?: RoutineSharePerson[]; documents?: boolean },
): Promise<RoutineShares> {
	return callPixel(
		actions,
		pixel("WorkShareCustomRoutine", { routineId, ...change }),
		routineSharesSchema,
	);
}

/** Stop sharing one of the owner's routines with these people; a routine they already made from it stays theirs. */
export function unshareRoutine(
	actions: InsightActions,
	routineId: string,
	users: RoutineSharePerson[],
): Promise<RoutineShares> {
	return callPixel(
		actions,
		pixel("WorkUnshareCustomRoutine", { routineId, users }),
		routineSharesSchema,
	);
}

/** The routines other people shared with the person, newest first. */
export async function listSharedRoutines(
	actions: InsightActions,
): Promise<SharedRoutine[]> {
	const { routines } = await callPixel(
		actions,
		pixel("WorkListSharedRoutines"),
		z.object({ routines: z.array(sharedRoutineSchema) }),
	);
	return routines;
}

/**
 * Save a shared routine as one of the person's own. It is saved turned off, with its run time in
 * the time zone of this browser, as a routine they make themselves is.
 */
export function addSharedRoutine(
	actions: InsightActions,
	shareId: string,
): Promise<AddedRoutine> {
	return callPixel(
		actions,
		pixel("WorkAddSharedRoutine", {
			shareId,
			timezone: Intl.DateTimeFormat().resolvedOptions().timeZone,
		}),
		addedRoutineSchema,
	);
}

/** Take a shared routine off the person's list; a routine they already made from it stays theirs. */
export async function removeSharedRoutine(
	actions: InsightActions,
	shareId: string,
): Promise<void> {
	await callPixel(
		actions,
		pixel("WorkRemoveSharedRoutine", { shareId }),
		z.unknown(),
	);
}
