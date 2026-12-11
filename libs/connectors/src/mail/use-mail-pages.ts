import { useCallback, useEffect, useRef, useState } from "react";
import { useTranslation } from "@semoss/i18n";
import { useInsight } from "@semoss/sdk/react";
import type { ConnectorAccount } from "../core/connector.types";
import {
	type ConnectorErrorInfo,
	classifyConnectorError,
	runConnectorPixel,
} from "../core/connector-pixel";
import type { ConnectorQuery } from "../core/use-connector-query";
import { parseMailPage } from "./mail.parsers";
import { mailSaveKey } from "./mail.threads";
import type { MailMessage } from "./mail.types";
import { MAIL_APPS } from "./mail-apps";

/** Filters that start a new mailbox pagination sequence. */
export interface MailPageOptions {
	provider: ConnectorAccount;
	folder: string;
	/** A search as a person types it, empty when nothing is searched for. */
	search: string;
	/** Words the sender's name or address has to contain. */
	from?: string;
	/** How many days back to read; every email in the folder when left out. */
	sinceDays?: number;
	unreadOnly: boolean;
	isGrouped: boolean;
}

/** A growing mailbox list and its separately recoverable page request. */
export interface MailPages extends ConnectorQuery<MailMessage[]> {
	hasMore: boolean;
	pageError: ConnectorErrorInfo | null;
	loadMore: () => void;
}

interface PageState {
	key: string;
	data: MailMessage[] | null;
	error: ConnectorErrorInfo | null;
	pageError: ConnectorErrorInfo | null;
	hasMore: boolean;
	isLoading: boolean;
}

interface PageRun {
	key: string;
	nextOffset: number;
	hasMore: boolean;
	isPending: boolean;
	isCancelled: boolean;
}

/** Read fixed-size pages; raw server counts advance the cursor independently of valid IDs. */
export const useMailPages = (options: MailPageOptions): MailPages => {
	const { provider, folder, search, from, sinceDays, unreadOnly, isGrouped } =
		options;
	const { insightId } = useInsight();
	const { t } = useTranslation("connectors");
	const key = JSON.stringify([
		insightId,
		provider,
		folder,
		search,
		unreadOnly,
		isGrouped,
		from,
		sinceDays,
	]);
	const [refreshId, setRefreshId] = useState(0);
	const [state, setState] = useState<PageState>({
		key,
		data: null,
		error: null,
		pageError: null,
		hasMore: false,
		isLoading: true,
	});
	const runRef = useRef<PageRun | null>(null);
	const emptyPageMessage = t("mail.emptyPage");

	const readPage = useCallback(
		async (run: PageRun): Promise<void> => {
			if (!insightId || run.isPending || run.isCancelled) return;
			run.isPending = true;
			const offset = run.nextOffset;
			setState((previous) => ({
				...previous,
				isLoading: true,
				pageError: null,
			}));
			try {
				const raw = await runConnectorPixel(
					MAIL_APPS[provider].pixels.listMail({
						folder,
						search,
						from,
						sinceDays,
						unreadOnly,
						limit: 25,
						offset,
					}),
					insightId,
				);
				if (run.isCancelled || runRef.current !== run) return;
				const page = parseMailPage(raw);
				if (page.rawCount === 0 && page.hasMore)
					throw new Error(emptyPageMessage);
				run.nextOffset += page.rawCount;
				run.hasMore = page.hasMore;
				setState((previous) => {
					const messages = new Map(
						(offset === 0 ? [] : (previous.data ?? [])).map(
							(message) => [message.id, message],
						),
					);
					for (const message of page.messages)
						if (!messages.has(message.id))
							messages.set(message.id, message);
					return {
						key: run.key,
						data: [...messages.values()],
						error: null,
						pageError: null,
						hasMore: page.hasMore,
						isLoading: false,
					};
				});
			} catch (error) {
				if (run.isCancelled || runRef.current !== run) return;
				const info = classifyConnectorError(error);
				setState((previous) => ({
					...previous,
					isLoading: false,
					error: previous.data === null ? info : null,
					pageError: previous.data === null ? null : info,
				}));
			} finally {
				run.isPending = false;
			}
		},
		[
			insightId,
			provider,
			folder,
			search,
			from,
			sinceDays,
			unreadOnly,
			emptyPageMessage,
		],
	);

	// refreshId explicitly starts a new sequence even when its filters are unchanged.
	// biome-ignore lint/correctness/useExhaustiveDependencies: explicit refresh sequence
	useEffect(() => {
		const run: PageRun = {
			key,
			nextOffset: 0,
			hasMore: true,
			isPending: false,
			isCancelled: false,
		};
		runRef.current = run;
		setState({
			key,
			data: null,
			error: null,
			pageError: null,
			hasMore: false,
			isLoading: true,
		});
		void readPage(run);
		return () => {
			run.isCancelled = true;
		};
	}, [key, readPage, refreshId]);

	const reload = useCallback(() => {
		if (runRef.current) runRef.current.isCancelled = true;
		setRefreshId((value) => value + 1);
	}, []);
	const loadMore = useCallback(() => {
		const run = runRef.current;
		if (run && run.key === key && run.hasMore) void readPage(run);
	}, [key, readPage]);
	const isCurrent = state.key === key;
	const data = isCurrent ? state.data : null;
	const error = isCurrent ? state.error : null;
	return {
		data,
		error,
		status:
			data !== null
				? "ready"
				: error
					? error.kind === "signIn"
						? "signedOut"
						: "error"
					: "loading",
		isRefreshing: data !== null && state.isLoading,
		hasMore: isCurrent && state.hasMore,
		pageError: isCurrent ? state.pageError : null,
		reload,
		loadMore,
	};
};

/**
 * A thread of a listing, or an email of it that belongs to no thread, as a
 * host that takes the whole listing needs it.
 */
export type MailListedThread =
	| {
			/** Ties the thread's emails together; a save reads the thread by it. */
			conversationId: string;
			/** The subject of its newest listed email, for the saved file's name. */
			subject?: string;
	  }
	| {
			/**
			 * An email that belongs to no thread, as every email in Outlook's
			 * Online Archive does: a save reads that one email.
			 */
			messageId: string;
	  };

/** The same key a saved conversation or individual message has in its viewer. */
export const mailListedThreadKey = (thread: MailListedThread): string =>
	mailSaveKey(
		"messageId" in thread
			? { id: thread.messageId }
			: { id: "", conversationId: thread.conversationId },
	);

/** A folder selection, optionally spanning its descendants. */
export interface MailThreadListing {
	/**
	 * One entry per thread or standalone email, in the order first listed.
	 */
	threads: MailListedThread[];
	/** Whether the listing may hold more than was read. */
	isCapped: boolean;
}

/** The most threads, emails that belong to none among them, one reading of a whole listing takes. */
export const MAIL_THREAD_LIMIT = 500;
// the reactors' largest page
const THREAD_PAGE_SIZE = 100;
// shortcut: 20 pages of 100 emails is where a whole-listing read stops, since a searched listing is read
// again from its first email for every page and ends at 1,000; read by a server-side cursor to go further
const THREAD_PAGE_LIMIT = 20;

/**
 * Read every thread of a mailbox listing, not only the page a list shows: the
 * folder as it is searched and narrowed. It reads page after page and keeps one
 * entry a thread, however many of its emails the listing holds. An email that
 * belongs to no conversation is an entry of its own, since nothing reads it as
 * a thread: a folder of Outlook's Online Archive holds no other kind.
 * It stops at {@link MAIL_THREAD_LIMIT} entries, at its page limit, and at a
 * page that holds nothing though more is said to follow, and says when it
 * stopped short.
 *
 * @param insightId - The insight the listing is read in.
 * @param options - The listing: the same options {@link useMailPages} reads its pages with.
 * @param signal - Stops a cancelled selection before it requests another page.
 * @return The threads, and whether there may be more.
 * @throws ConnectorSignInError when the account has to sign in, or Error when a page could not be read.
 */
export const readMailThreads = async (
	insightId: string,
	options: Omit<MailPageOptions, "isGrouped">,
	signal?: AbortSignal,
): Promise<MailThreadListing> => {
	const { provider, folder, search, from, sinceDays, unreadOnly } = options;
	const threads = new Map<string, MailListedThread>();
	let offset = 0;
	for (let page = 0; page < THREAD_PAGE_LIMIT; page += 1) {
		signal?.throwIfAborted();
		const { messages, rawCount, hasMore } = parseMailPage(
			await runConnectorPixel(
				MAIL_APPS[provider].pixels.listMail({
					folder,
					search,
					from,
					sinceDays,
					unreadOnly,
					limit: THREAD_PAGE_SIZE,
					offset,
				}),
				insightId,
			),
		);
		signal?.throwIfAborted();
		for (const [index, message] of messages.entries()) {
			// what a save of the email is known by: its thread, or itself
			const key = mailSaveKey(message);
			if (threads.has(key)) continue;
			threads.set(
				key,
				message.conversationId
					? {
							conversationId: message.conversationId,
							subject: message.subject,
						}
					: { messageId: message.id },
			);
			if (threads.size >= MAIL_THREAD_LIMIT) {
				return {
					threads: [...threads.values()],
					isCapped: hasMore || index < messages.length - 1,
				};
			}
		}
		// a page with nothing in it is the end, whatever it says of more: asking again would never stop
		if (!hasMore || rawCount === 0) {
			return { threads: [...threads.values()], isCapped: hasMore };
		}
		offset += rawCount;
	}
	return { threads: [...threads.values()], isCapped: true };
};
