import { z } from "@semoss/ui/next";
import { callPixel, type InsightActions, pixel } from "@/lib/pixel";
import { getConnection } from "./connection";
import { listTeamsChats, TEAMS_SELF_CHAT_ID } from "./microsoft";
import type { TeamsChat } from "./microsoft-schemas";

/** One address observed in the user's Microsoft 365 activity. */
export interface MicrosoftPerson {
	address: string;
	name?: string;
	at?: string | null;
	title?: string;
}

/** An existing Teams conversation identified independently of its participants. */
export interface MicrosoftChat {
	id: string;
	title: string;
	detail?: string;
}

const email = z.email();
const RECENT_CACHE_MS = 5 * 60_000;
const directoryPage = z.object({
	items: z.array(
		z.object({
			email: z.string(),
			name: z.string().nullish(),
			title: z.string().nullish(),
		}),
	),
});
const sentPage = z.object({
	messages: z.array(
		z.object({
			to: z.array(z.string()).default([]),
			cc: z.array(z.string()).default([]),
			sentDate: z.string().nullish(),
		}),
	),
});

async function readRecentPeople(actions: InsightActions) {
	const [teams, outlook, connection] = await Promise.allSettled([
		listTeamsChats(actions, 50),
		callPixel(
			actions,
			pixel("MicrosoftOutlookListMail", {
				folder: "sentitems",
				limit: 100,
				sinceDays: 90,
				includeBody: false,
			}),
			sentPage,
		),
		getConnection(actions),
	]);
	const activityUnavailable =
		teams.status === "rejected" && outlook.status === "rejected";
	if (activityUnavailable && connection.status === "rejected")
		throw new Error("Microsoft 365 activity could not be loaded.");

	const people: MicrosoftPerson[] = [];
	if (teams.status === "fulfilled") {
		for (const chat of teams.value.chats) {
			if (chat.chatType === "meeting" || chat.id === TEAMS_SELF_CHAT_ID)
				continue;
			for (const member of chat.members) {
				if (member.email)
					people.push({
						address: member.email,
						name: member.name,
						at: chat.lastUpdatedDateTime,
					});
			}
		}
	}
	if (outlook.status === "fulfilled") {
		for (const message of outlook.value.messages) {
			for (const address of [...message.to, ...message.cc])
				people.push({ address, at: message.sentDate });
		}
	}
	return {
		people,
		activityUnavailable,
		chats: teams.status === "fulfilled" ? teams.value.chats : [],
		owner:
			connection.status === "fulfilled" &&
			connection.value.microsoft.signedIn
				? connection.value.microsoft.account
				: undefined,
	};
}

const cache = new WeakMap<
	InsightActions,
	{ expiresAt: number; result: ReturnType<typeof readRecentPeople> }
>();

/** Read bounded header and chat metadata once per insight for all compose fields. */
export function loadMicrosoftPeople(actions: InsightActions) {
	const cached = cache.get(actions);
	if (cached && cached.expiresAt > Date.now()) return cached.result;
	const result = readRecentPeople(actions).catch((error: unknown) => {
		if (cache.get(actions)?.result === result) cache.delete(actions);
		throw error;
	});
	cache.set(actions, { result, expiresAt: Date.now() + RECENT_CACHE_MS });
	return result;
}

/** Look beyond recent activity using the current user's Microsoft directory access. */
export async function searchMicrosoftRecipients(
	actions: InsightActions,
	query: string,
): Promise<MicrosoftPerson[]> {
	const { items } = await callPixel(
		actions,
		pixel("BrainSearchMicrosoftRecipients", { query }),
		directoryPage,
	);
	return items.map(({ email, name, title }) => ({
		address: email,
		name: name ?? undefined,
		title: title ?? undefined,
	}));
}

const timestamp = (person: MicrosoftPerson) => Date.parse(person.at ?? "") || 0;

function searchWords(query: string) {
	return query
		.toLowerCase()
		.trim()
		.split(/[\s,]+/)
		.filter(Boolean);
}

/** Match visible Teams chats by title or participants and keep the most recent matches. */
export function findMicrosoftChats(
	chats: TeamsChat[],
	query: string,
	owner?: string | null,
): MicrosoftChat[] {
	const words = searchWords(query);
	const myEmail = owner?.trim().toLowerCase();
	const seen = new Set<string>();
	const activity = (chat: TeamsChat) =>
		Date.parse(chat.lastUpdatedDateTime ?? chat.createdDateTime ?? "") || 0;
	return [...chats]
		.sort((a, b) => activity(b) - activity(a))
		.flatMap((chat) => {
			if (
				chat.isHidden ||
				chat.id === TEAMS_SELF_CHAT_ID ||
				seen.has(chat.id)
			)
				return [];
			seen.add(chat.id);
			const members = chat.members.filter(
				(member) =>
					!myEmail || member.email?.trim().toLowerCase() !== myEmail,
			);
			const names = members.flatMap(
				(member) => member.name?.trim() || member.email?.trim() || [],
			);
			const participants = [...new Set(names)].join(", ");
			const title =
				chat.topic?.trim() || chat.displayName?.trim() || participants;
			if (!title) return [];
			const searchable = [
				title,
				participants,
				...members.map((member) => member.email),
			]
				.join(" ")
				.toLowerCase();
			return words.every((word) => searchable.includes(word))
				? [
						{
							id: chat.id,
							title,
							detail:
								chat.topic?.trim() && participants !== title
									? participants
									: undefined,
						},
					]
				: [];
		})
		.slice(0, query.trim() ? 12 : 6);
}

/** Deduplicate addresses and show recent matches first. */
export function findMicrosoftPeople(
	people: MicrosoftPerson[],
	query: string,
	hiddenAddresses: string[],
	directory: MicrosoftPerson[] = [],
) {
	const hidden = new Set(
		hiddenAddresses.map((address) => address.trim().toLowerCase()),
	);
	const byAddress = new Map<string, MicrosoftPerson>();
	const directoryResults = new Set(
		directory.map((person) => person.address.trim().toLowerCase()),
	);
	for (const person of [...people, ...directory]) {
		const address = person.address.trim().toLowerCase();
		if (!email.safeParse(address).success || hidden.has(address)) continue;
		const previous = byAddress.get(address);
		const name = person.name?.trim();
		byAddress.set(address, {
			address,
			name: previous?.name || (name !== address ? name : undefined),
			title: previous?.title || person.title,
			at:
				previous && timestamp(previous) > timestamp(person)
					? previous.at
					: person.at,
		});
	}
	const words = searchWords(query);
	return [...byAddress.values()]
		.filter(
			({ name, address }) =>
				directoryResults.has(address) ||
				words.every((word) =>
					`${name ?? ""} ${address}`.toLowerCase().includes(word),
				),
		)
		.sort((a, b) => timestamp(b) - timestamp(a))
		.slice(0, 12);
}
