import { createElement, useCallback, useEffect, useMemo, useRef } from "react";
import {
	addProjectUserPermissions,
	editProjectUserPermissions,
	getProjectUsers,
	getProjectUsersNoCredentials,
	type PostUser,
	removeProjectUserPermissions,
} from "@semoss/sdk";
import type {
	AddMembersCandidate,
	MembersSource,
	MemberUser,
} from "@semoss/shared";
import { parseTimestampWithUtcDefault } from "@semoss/utility/date";
import { AccessEndsEditor } from "./access-ends-editor";
import { AddPeopleAccessEnd } from "./add-people-access-end";

// the one level a twin is shared at: people chat with it and read what it knows, and change nothing
const ACCESS = "READ_ONLY";

interface TwinPeopleOptions {
	/**
	 * Told who was just given access and until when, as the day was picked
	 * (`2026-12-31`, or "" for no end), so the page can offer to tell them.
	 */
	onAdded?: (people: AddMembersCandidate[], accessEnds: string) => void;
}

/**
 * When access ends, as the list words it.
 *
 * @param value - The end the server keeps, in UTC, with or without saying so.
 * @returns Such as "Until Dec 31, 2026"; undefined for access with no end, or
 * a value that is not a time.
 */
export function accessEndLabel(value: unknown): string | undefined {
	if (typeof value !== "string" || !value.trim()) return undefined;
	const end = parseTimestampWithUtcDefault(value.trim());
	return end.isValid()
		? `Until ${end.toDate().toLocaleDateString(undefined, { dateStyle: "medium" })}`
		: undefined;
}

/**
 * The end of the day the owner picked, as the server takes it.
 *
 * @param day - A date input's value; empty for no end.
 * @returns An ISO date and time in UTC, or undefined for no end.
 * @throws when the day cannot be read or is over, so access is never given
 * without the end its owner asked for.
 */
export function accessEndOf(day: string): string | undefined {
	if (!day) return undefined;
	const end = new Date(`${day}T23:59:59`);
	if (Number.isNaN(end.getTime()))
		throw new Error("Choose the day access ends again.");
	if (end.getTime() < Date.now())
		throw new Error("The day access ends has already passed.");
	return end.toISOString();
}

/**
 * Sets when a person's access ends: read-only, to the end of the day picked, or
 * with no end when the day is empty. The change keeps the same access level.
 *
 * @param twinId - The owner's twin.
 * @param member - The person whose end changes.
 * @param day - A date input's value; empty to remove the end.
 * @throws when the day is over or the server does not save it.
 */
async function saveAccessEnds(
	twinId: string,
	member: MemberUser,
	day: string,
): Promise<void> {
	const endDate = accessEndOf(day) ?? null;
	const isSaved = await editProjectUserPermissions(
		twinId,
		[
			{
				userid: member.id,
				type: member.type || null,
				permission: ACCESS,
			},
		],
		false,
		endDate,
	);
	if (!isSaved) throw new Error("Could not change the due date.");
}

/**
 * The source the shared members table reads a twin's people from: the people
 * the owner named, who can chat with it. Only read-only access is listed,
 * given and taken away, so the owner (and anyone made an editor elsewhere) is
 * never in the list and cannot be removed from it.
 *
 * @param twinId - The owner's twin.
 * @param options - Who to tell of an add, and until when they were given access.
 * @returns The source, stable while the twin stays the same.
 */
export function useTwinPeopleSource(
	twinId: string,
	{ onAdded }: TwinPeopleOptions = {},
): MembersSource {
	// read when people are added: a new callback must not reload the list
	const latest = useRef({ onAdded });
	useEffect(() => {
		latest.current = { onAdded };
	}, [onAdded]);
	// the end day the Add People dialog picked; read when people are added
	const accessEndsRef = useRef("");
	// stable, so the dialog's picker sets its day once on each open
	const setAccessEnds = useCallback((day: string) => {
		accessEndsRef.current = day;
	}, []);
	return useMemo<MembersSource>(
		() => ({
			memberLabel: "Person",
			addLabel: "Add People",
			load: async (searchTerm, limit, offset) => {
				const { members, totalMembers } = await getProjectUsers(
					twinId,
					false,
					searchTerm || undefined,
					ACCESS,
					limit,
					offset,
				);
				return {
					members: (members ?? []).map((member) => {
						const endsOn =
							"end_date" in member &&
							typeof member.end_date === "string"
								? member.end_date
								: undefined;
						return {
							id: member.id,
							name: member.name || member.email || member.id,
							type: member.type ?? "",
							email: member.email ?? "",
							permission: "",
							permission_granted_by: "",
							permission_granted_by_type: "",
							date_added: member.date_added ?? "",
							// the server sends it with each person; the user type leaves it out
							access_ends: accessEndLabel(endsOn),
							access_ends_on: endsOn || undefined,
						};
					}),
					total: Number(totalMembers) || 0,
				};
			},
			renderAccessEnds: (member) =>
				createElement(AccessEndsEditor, {
					key: `${member.type}:${member.id}`,
					name: member.name,
					endsOn: member.access_ends_on,
					onSave: (day: string) =>
						saveAccessEnds(twinId, member, day),
				}),
			remove: async (members) => {
				const isRemoved = await removeProjectUserPermissions(
					twinId,
					members.map((member) => ({
						id: member.id,
						type: member.type || null,
					})),
					false,
				);
				if (!isRemoved) throw new Error("Could not remove access.");
			},
			people: {
				title: "Add People",
				description:
					"They can chat with this persona, open the copies it holds and read its instructions.",
				successMessage: "People added",
				compact: true,
				renderOptions: () =>
					createElement(AddPeopleAccessEnd, {
						onChange: setAccessEnds,
					}),
				load: async (searchTerm, limit, offset, msGraphLookup) =>
					(
						await getProjectUsersNoCredentials(
							twinId,
							false,
							searchTerm || undefined,
							limit,
							offset,
							msGraphLookup,
						)
					).map((user) => ({
						id: user.id,
						type: user.type ?? "",
						name: user.name ?? null,
						email: user.email ?? null,
						// present on a directory result, which the user type leaves out
						username:
							"username" in user &&
							typeof user.username === "string"
								? user.username
								: null,
					})),
				add: async (people) => {
					const accessEnds = accessEndsRef.current;
					const endDate = accessEndOf(accessEnds);
					const users = people.map(
						(person): PostUser => ({
							userid: person.id,
							type: person.type,
							name: person.name,
							email: person.email,
							username: person.username,
							permission: ACCESS,
						}),
					);
					const isAdded = endDate
						? await addProjectUserPermissions(
								twinId,
								users,
								false,
								endDate,
							)
						: await addProjectUserPermissions(twinId, users, false);
					if (!isAdded)
						throw new Error("Could not add these people.");
					latest.current.onAdded?.(people, accessEnds);
				},
			},
		}),
		[twinId, setAccessEnds],
	);
}
