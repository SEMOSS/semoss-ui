import type {
	AccessPerson,
	PermissionBatch,
	PermissionTargetResourceType,
	TeamPerson,
	TeamPersonChange,
	TeamRole,
} from "@semoss/sdk";
import { formatLocalDateTime } from "@semoss/utility/date";
import { isSameEndDay } from "@/features/bulk-access-management/permission-batch";
import type { ReviewItem } from "@/features/bulk-access-management/permission-batch-review-dialog";

/** The changes staged for one of a team's lists: its members or its managers */
export interface TeamPeopleEdits {
	/** People to add, by key, each with when their membership is to end */
	adds: ReadonlyMap<string, TeamPerson>;
	/** Keys of people to remove */
	removals: ReadonlySet<string>;
	/**
	 * When the memberships of people already in the list are to end, by key, or
	 * null for never. No one is here and in the removals too.
	 */
	endDates: ReadonlyMap<string, string | null>;
}

/** The changes staged for a custom team, to its members and to its managers */
export type TeamEdits = Readonly<Record<TeamRole, TeamPeopleEdits>>;

/** The team's people now, in each list */
export type TeamPeopleByRole = Readonly<Record<TeamRole, TeamPerson[]>>;

/** A list with nothing staged */
export const NO_PEOPLE_EDITS: TeamPeopleEdits = {
	adds: new Map(),
	removals: new Set(),
	endDates: new Map(),
};

/** A team with nothing staged */
export const NO_TEAM_EDITS: TeamEdits = {
	MEMBERS: NO_PEOPLE_EDITS,
	MANAGERS: NO_PEOPLE_EDITS,
};

/** The lists, in the order a team's Bulk Access Management and the review show them */
export const TEAM_ROLES: readonly TeamRole[] = ["MEMBERS", "MANAGERS"];

/** The permission batch target that changes each list */
const TARGET_RESOURCE_TYPES: Record<TeamRole, PermissionTargetResourceType> = {
	MEMBERS: "TEAM",
	MANAGERS: "TEAM_MANAGERS",
};

/**
 * The key of a team's member or manager. A team keeps each person's login, so
 * two people with the same id on different logins are different people.
 *
 * @param person - a person
 * @returns the key
 */
export const getTeamPersonKey = (person: AccessPerson): string =>
	`USER:${person.type}:${person.id}`;

/**
 * @param person - a person
 * @returns the text they are shown by
 */
export const getPersonName = (person: AccessPerson): string =>
	person.name || person.email || person.id;

/**
 * @param edits - the staged changes to one list
 * @returns how many changes they make
 */
export const countPeopleChanges = (edits: TeamPeopleEdits): number =>
	edits.adds.size + edits.removals.size + edits.endDates.size;

/**
 * @param edits - the staged changes
 * @returns how many changes they make, to both lists
 */
export const countTeamChanges = (edits: TeamEdits): number =>
	TEAM_ROLES.reduce(
		(count, role) => count + countPeopleChanges(edits[role]),
		0,
	);

/**
 * @param endDate - when a membership ends, or null for never
 * @returns such as "Until Dec 31, 2026", or "No End Date"
 */
const describeEndDate = (endDate: string | null): string => {
	const day = formatLocalDateTime(endDate ?? undefined, "MMM D, YYYY");
	return day ? `Until ${day}` : "No End Date";
};

/**
 * Stages when someone's membership ends: with their addition when the changes
 * add them, and as a change when they are already a member. Going back to the day
 * it ends now drops the change.
 *
 * @param edits - the staged changes to the members
 * @param person - the person, as the changes add them or as they are now
 * @param endDate - when their membership is to end, or null for never
 * @returns the changes with the end date
 */
export const withEndDate = (
	edits: TeamPeopleEdits,
	person: TeamPerson,
	endDate: string | null,
): TeamPeopleEdits => {
	const key = getTeamPersonKey(person);
	if (edits.adds.has(key)) {
		return {
			...edits,
			adds: new Map(edits.adds).set(key, { ...person, endDate }),
		};
	}
	const endDates = new Map(edits.endDates);
	if (isSameEndDay(person.endDate, endDate)) {
		endDates.delete(key);
	} else {
		endDates.set(key, endDate);
	}
	return { ...edits, endDates };
};

/** The permission batches to save, and how the review lists their changes */
interface TeamBatches {
	/** A batch for each list that changes, members first */
	batches: PermissionBatch[];
	/** The list each batch changes, in the same order */
	roles: TeamRole[];
	/** Every change, as the review lists it; the key is the person's key */
	items: ReviewItem[];
}

/**
 * Turns a team's staged changes into the permission batches to save: one for
 * its members and one for its managers, each only when it changes.
 *
 * @param groupId - the custom team
 * @param edits - the staged changes
 * @param current - the team's members and managers now
 * @returns the batches, the list each changes, and the review's items
 */
export const buildTeamBatches = (
	groupId: string,
	edits: TeamEdits,
	current: TeamPeopleByRole,
): TeamBatches => {
	const result: TeamBatches = { batches: [], roles: [], items: [] };
	for (const role of TEAM_ROLES) {
		const changes: {
			key: string;
			change: TeamPersonChange;
			person: AccessPerson;
			detail: string;
		}[] = [];
		for (const [key, person] of edits[role].adds) {
			changes.push({
				key,
				change: {
					action: "ADD",
					subject: {
						category: "USER",
						id: person.id,
						type: person.type,
					},
					...(person.endDate
						? { to: { endDate: person.endDate } }
						: {}),
				},
				person,
				detail: person.endDate ? describeEndDate(person.endDate) : "",
			});
		}
		// a staged change to someone no longer in the list is left out
		for (const person of current[role]) {
			const key = getTeamPersonKey(person);
			const subject = {
				category: "USER" as const,
				id: person.id,
				type: person.type,
			};
			const endDate = edits[role].endDates.get(key);
			if (edits[role].removals.has(key)) {
				changes.push({
					key,
					change: { action: "REMOVE", subject },
					person,
					detail: "",
				});
			} else if (endDate !== undefined) {
				changes.push({
					key,
					change: { action: "CHANGE", subject, to: { endDate } },
					person,
					detail: describeEndDate(endDate),
				});
			}
		}
		if (changes.length === 0) {
			continue;
		}
		const batchIndex = result.batches.length;
		// it reads in the middle of the review's sentences too
		const where =
			role === "MANAGERS"
				? `${groupId} team managers`
				: `${groupId} team members`;
		result.batches.push({
			target: { resourceType: TARGET_RESOURCE_TYPES[role], id: groupId },
			changes: changes.map((item) => item.change),
		});
		result.roles.push(role);
		result.items.push(
			...changes.map((item, changeIndex) => ({
				batchIndex,
				changeIndex,
				key: item.key,
				where,
				action: item.change.action,
				name: getPersonName(item.person),
				category: "USER" as const,
				type: item.person.type,
				id: item.person.id,
				email: item.person.email,
				// the Added and Removed pills say the rest
				detail: item.detail,
			})),
		);
	}
	return result;
};

/**
 * Drops the staged changes the team's lists already show, after they are read
 * again: adds of people now in a list, removals of people no longer in it, and
 * end dates that are already the staged ones. When someone the changes add until
 * a day was added meanwhile, the day is kept as a change to their membership.
 *
 * @param edits - the staged changes
 * @param current - the team's members and managers as just read
 * @returns the changes still to make
 */
export const withoutSettledChanges = (
	edits: TeamEdits,
	current: TeamPeopleByRole,
): TeamEdits => {
	const next: Record<TeamRole, TeamPeopleEdits> = { ...edits };
	for (const role of TEAM_ROLES) {
		const { adds, removals, endDates } = edits[role];
		const byKey = new Map(
			current[role].map((person) => [getTeamPersonKey(person), person]),
		);
		let left: TeamPeopleEdits = {
			adds: new Map([...adds].filter(([key]) => !byKey.has(key))),
			removals: new Set([...removals].filter((key) => byKey.has(key))),
			endDates: new Map(),
		};
		for (const [key, person] of byKey) {
			const endDate = endDates.get(key) ?? adds.get(key)?.endDate;
			if (endDate || endDates.has(key)) {
				left = withEndDate(left, person, endDate ?? null);
			}
		}
		next[role] = left;
	}
	return next;
};

/**
 * Drops staged changes to one list, such as the blocked ones
 *
 * @param edits - the staged changes to the list
 * @param keys - the people's keys
 * @returns the changes without them
 */
export const withoutPeople = (
	edits: TeamPeopleEdits,
	keys: Iterable<string>,
): TeamPeopleEdits => {
	const adds = new Map(edits.adds);
	const removals = new Set(edits.removals);
	const endDates = new Map(edits.endDates);
	for (const key of keys) {
		adds.delete(key);
		removals.delete(key);
		endDates.delete(key);
	}
	return { adds, removals, endDates };
};
