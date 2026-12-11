import { useEffect, useMemo, useRef } from "react";
import { searchForUser } from "@semoss/sdk";
import { useInsight } from "@semoss/sdk/react";
import { type MembersSource, useIsCurrentLogin } from "@semoss/shared";
import { parseTimestampWithUtcDefault } from "@semoss/utility/date";
import {
	listRoutineShares,
	type RoutineShares,
	shareRoutine,
	unshareRoutine,
} from "./api/routine-shares";

interface RoutineShareOptions {
	/** Whether the routine's reference documents go along, as the box stands when people are added. */
	documents: boolean;
	/** Told what the server holds each time the list is read, which is after every add and removal too. */
	onShares: (shares: RoutineShares) => void;
}

/** The key a person is matched on: a login's type and id. */
const personKey = (type: string, id: string): string => `${type}:${id}`;

/** The day a routine was shared with someone, as the list words it; empty for a value that is not a time. */
function sharedOn(value: string | null): string {
	if (!value) return "";
	const day = parseTimestampWithUtcDefault(value);
	return day.isValid()
		? day.toDate().toLocaleDateString(undefined, { dateStyle: "medium" })
		: "";
}

/**
 * The source the shared members table reads a routine's shares from: the
 * people its owner named, who can each add it as a routine of their own. Only
 * people who already have an account are offered, never the organization's
 * directory, since a share is found by signing in.
 *
 * @param routineId - The owner's routine.
 * @param options - The documents box, and who to tell what the server holds.
 * @returns The source, stable while the routine stays the same.
 */
export function useRoutineShareSource(
	routineId: string,
	{ documents, onShares }: RoutineShareOptions,
): MembersSource {
	const { actions } = useInsight();
	const isCurrentLogin = useIsCurrentLogin();
	// read when the list loads or people are added: a tick of the box must not reload the list
	const latest = useRef({ documents, onShares, isCurrentLogin });
	useEffect(() => {
		latest.current = { documents, onShares, isCurrentLogin };
	}, [documents, onShares, isCurrentLogin]);
	// every load reads all the people, so it keeps who they are for the add window
	const sharedKeys = useRef<Set<string>>(new Set());

	return useMemo<MembersSource>(
		() => ({
			// a row is a share: removing one takes the routine back, it deletes nobody
			memberLabel: "Share",
			addLabel: "Add People",
			load: async (searchTerm, limit, offset) => {
				// a routine is shared with few people, so they are read at once and searched here
				const shares = await listRoutineShares(actions, routineId);
				sharedKeys.current = new Set(
					shares.people.map((person) =>
						personKey(person.userType, person.userId),
					),
				);
				latest.current.onShares(shares);
				const term = searchTerm.trim().toLowerCase();
				const matches = shares.people.filter(
					(person) =>
						!term ||
						[person.name, person.email, person.userId].some(
							(value) => value?.toLowerCase().includes(term),
						),
				);
				return {
					members: matches
						.slice(offset, offset + limit)
						.map((person) => ({
							id: person.userId,
							name: person.name || person.email || person.userId,
							type: person.userType,
							email: person.email ?? "",
							permission: "",
							permission_granted_by: "",
							permission_granted_by_type: "",
							date_added: sharedOn(person.sharedAt),
						})),
					total: matches.length,
				};
			},
			remove: async (members) => {
				await unshareRoutine(
					actions,
					routineId,
					members.map((member) => ({
						userId: member.id,
						userType: member.type,
					})),
				);
			},
			people: {
				title: "Add People",
				description:
					"Each person can add this routine as one of their own. It runs as them, and its results go only to them.",
				successMessage: "Routine shared",
				load: async (searchTerm, limit, offset) =>
					(
						await searchForUser(searchTerm, {
							limit,
							offset,
							msGraphLookup: false,
						})
					).flatMap((person) =>
						person.type
							? [
									{
										id: person.id,
										type: person.type,
										name: person.name,
										email: person.email,
										username: person.username,
									},
								]
							: [],
					),
				getUnavailableReason: (person) => {
					if (latest.current.isCurrentLogin(person.type, person.id))
						return "This is you";
					return sharedKeys.current.has(
						personKey(person.type, person.id),
					)
						? "Already shared"
						: null;
				},
				add: async (people) => {
					await shareRoutine(actions, routineId, {
						users: people.map((person) => ({
							userId: person.id,
							userType: person.type,
						})),
						documents: latest.current.documents,
					});
				},
			},
		}),
		[actions, routineId],
	);
}
