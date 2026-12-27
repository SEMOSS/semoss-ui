import { useEffect, useState } from "react";
import {
	getTeamsMessages,
	listTeamsChats,
} from "@/features/connectors/api/microsoft";
import type { TeamsChat } from "@/features/connectors/api/microsoft-schemas";
import type { InsightActions } from "@/lib/pixel";
import { hostedImageIds } from "./use-teams-chat-images";

// the chat every user has with themselves
const SELF_CHAT_ID = "48:notes";
const RECENT_CHATS = 50;
const SHOWN_MESSAGES = 6;

export interface ChatHistoryMessage {
	id: string;
	fromName: string;
	/** For the person's photo. */
	fromEmail?: string;
	at: string;
	body: string;
	html?: string;
	/** Names of the files attached to the message. */
	files: string[];
	/** Pictures pasted into the message, by their hosted content id. */
	imageIds: string[];
	isOwn: boolean;
}

export interface ChatHistory {
	chatId?: string;
	/** Who the chat is with, when it is known. */
	people: string[];
	messages: ChatHistoryMessage[];
	isLoading: boolean;
}

const norm = (value: string | undefined): string =>
	(value ?? "").trim().toLowerCase();

/** The recent chat whose people, besides the owner, are exactly the ones named. */
function findChat(
	chats: TeamsChat[],
	recipients: string[],
	ownEmail: string,
): TeamsChat | undefined {
	const wanted = new Set(recipients.map(norm).filter(Boolean));
	return chats.find((chat) => {
		const others = chat.members
			.map((member) => norm(member.email))
			.filter((email) => email && email !== ownEmail);
		return (
			others.length === wanted.size &&
			others.every((email) => wanted.has(email))
		);
	});
}

/** The latest messages of the chat a send goes to: named by id, or found from the people it is for. */
export function useTeamsChatHistory(
	actions: InsightActions | undefined,
	chatId: string | undefined,
	recipients: string[],
	owner: { name?: string; email?: string } | null | undefined,
): ChatHistory {
	const [read, setRead] = useState<{
		key: string;
		history: Omit<ChatHistory, "isLoading">;
	} | null>(null);
	const ownEmail = norm(owner?.email);
	const ownName = norm(owner?.name);
	const key = JSON.stringify([chatId ?? null, recipients]);
	useEffect(() => {
		// the key carries the inputs, so a new array of the same people does not read again
		const [, recipients] = JSON.parse(key) as [string | null, string[]];
		if (!actions || (!chatId && recipients.length === 0)) return;
		let isCurrent = true;
		const load = async (): Promise<Omit<ChatHistory, "isLoading">> => {
			let id = chatId;
			let chat: TeamsChat | undefined;
			if (
				!id &&
				recipients.length === 1 &&
				norm(recipients[0]) === ownEmail
			)
				id = SELF_CHAT_ID;
			if (!id || id !== SELF_CHAT_ID) {
				const { chats } = await listTeamsChats(actions, RECENT_CHATS);
				chat = id
					? chats.find((item) => item.id === id)
					: findChat(chats, recipients, ownEmail);
				id = id ?? chat?.id;
			}
			if (!id) return { people: [], messages: [] };
			const { messages } = await getTeamsMessages(actions, id);
			const ownId = chat?.members.find(
				(member) => norm(member.email) === ownEmail,
			)?.userId;
			const emailById = new Map(
				(chat?.members ?? []).map((member) => [
					member.userId,
					member.email,
				]),
			);
			const people = (chat?.members ?? [])
				.filter((member) => norm(member.email) !== ownEmail)
				.map((member) => member.name || member.email || "")
				.filter(Boolean);
			const shown = messages
				.filter((message) => !message.isDeleted)
				.sort((left, right) =>
					String(left.createdDateTime ?? "").localeCompare(
						String(right.createdDateTime ?? ""),
					),
				)
				.slice(-SHOWN_MESSAGES);
			return {
				chatId: id,
				people:
					people.length || !chat
						? people
						: [chat.topic || chat.displayName || ""].filter(
								Boolean,
							),
				messages: shown.map((message) => ({
					id: message.id,
					fromName: message.fromName || "Participant",
					fromEmail:
						(message.fromId
							? emailById.get(message.fromId)
							: undefined) ||
						(id === SELF_CHAT_ID ? ownEmail : undefined) ||
						undefined,
					at: String(message.createdDateTime ?? ""),
					body: message.body,
					html:
						message.displayBody?.contentType === "html"
							? message.displayBody.content
							: undefined,
					imageIds:
						message.displayBody?.contentType === "html"
							? hostedImageIds(message.displayBody.content)
							: [],
					files: (message.attachments ?? [])
						.filter(
							(attachment) =>
								attachment.isFile && attachment.name,
						)
						.map((attachment) => attachment.name as string),
					isOwn:
						id === SELF_CHAT_ID ||
						(Boolean(ownId) && message.fromId === ownId) ||
						(Boolean(ownName) &&
							norm(message.fromName) === ownName),
				})),
			};
		};
		load().then(
			(history) => {
				if (isCurrent) setRead({ key, history });
			},
			() => {
				// a missing history never blocks the send
				if (isCurrent)
					setRead({ key, history: { people: [], messages: [] } });
			},
		);
		return () => {
			isCurrent = false;
		};
	}, [actions, chatId, key, ownEmail, ownName]);
	const current = read?.key === key ? read.history : null;
	return {
		chatId: current?.chatId,
		people: current?.people ?? [],
		messages: current?.messages ?? [],
		isLoading:
			Boolean(actions && (chatId || recipients.length)) && !current,
	};
}
