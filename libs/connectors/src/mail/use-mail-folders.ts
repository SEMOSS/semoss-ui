import { useCallback, useRef, useState } from "react";
import { useTranslation } from "@semoss/i18n";
import { useInsight } from "@semoss/sdk/react";
import type { ConnectorAccount } from "../core/connector.types";
import {
	type ConnectorErrorInfo,
	classifyConnectorError,
	runConnectorPixel,
} from "../core/connector-pixel";
import {
	type ConnectorQuery,
	useConnectorQuery,
} from "../core/use-connector-query";
import { orderMailFolders } from "./mail.folders";
import { parseMailFolderPage } from "./mail.parsers";
import type { MailFolder, MailFolderPage } from "./mail.types";
import { MAIL_APPS } from "./mail-apps";

/** The folders a mailbox holds past the ones read, for whoever shows them to offer the rest. */
export interface MailFoldersMore {
	/** Whether the next batch is being read. */
	isLoading: boolean;
	/** Why the next batch could not be read, until it is asked for again. */
	error: ConnectorErrorInfo | null;
	/** Read the next batch and add its folders to the ones read. */
	load: () => void;
}

/** A mailbox's folder listing, and its folders in the order a mail app shows them. */
export interface MailFolders extends ConnectorQuery<MailFolder[]> {
	/**
	 * A mailbox tree starts with the inbox under its well known name.
	 * A scoped listing contains only the immediate children Outlook returned.
	 */
	folders: MailFolder[];
	/**
	 * Present while the mailbox holds folders that were not read: the server
	 * gives a mailbox's folders a batch at a time, and only the first batch is
	 * read unasked.
	 */
	more?: MailFoldersMore;
}

/** The batches read after a mailbox's first one. */
interface LaterBatches {
	/** The first batch they follow, which says whose they are. */
	first: MailFolderPage | null;
	pages: MailFolderPage[];
	isLoading: boolean;
	error: ConnectorErrorInfo | null;
}

const NO_LATER_BATCHES: LaterBatches = {
	first: null,
	pages: [],
	isLoading: false,
	error: null,
};

/**
 * Read the places a mailbox files mail, nested ones included, for a folder
 * picker or a folder tree. The first batch is read at once; a mailbox that
 * holds more says so, and reads the next batch when asked.
 *
 * @param provider - The account whose mailbox is read, or null to read none
 * yet, which leaves the listing idle.
 * @param parentId - Read only the immediate children of this Outlook folder.
 * @return The listing and the ordered folders.
 */
export const useMailFolders = (
	provider: ConnectorAccount | null,
	parentId?: string,
): MailFolders => {
	const { t } = useTranslation("connectors");
	const { insightId } = useInsight();
	const pixels =
		provider && (parentId === undefined || provider === "microsoft")
			? MAIL_APPS[provider].pixels
			: null;
	const parsePage = useCallback(
		(raw: unknown) => parseMailFolderPage(raw, parentId),
		[parentId],
	);
	const query = useConnectorQuery(
		pixels?.listFolders(0, parentId) ?? null,
		parsePage,
	);
	const first = query.data;
	const [laterBatches, setLaterBatches] = useState(NO_LATER_BATCHES);
	// the first batch of the listing whose next batch is being read: a second
	// press before the screen has caught up would read the same batch twice,
	// and the batch after it would then skip folders
	const reading = useRef<MailFolderPage | null>(null);
	// later batches belong to the first batch they were read after, so a
	// mailbox read again, or another mailbox, starts from its own first batch
	const later =
		laterBatches.first === first ? laterBatches : NO_LATER_BATCHES;
	const pages = first ? [first, ...later.pages] : [];
	const last = pages[pages.length - 1];

	// a mailbox that changed between two batches can list a folder in both
	const read = new Map<string, MailFolder>();
	for (const page of pages) {
		for (const folder of page.folders) {
			if (!read.has(folder.id)) read.set(folder.id, folder);
		}
	}
	const data = first ? [...read.values()] : null;

	const load = (): void => {
		if (!pixels || !insightId || !first || reading.current === first) {
			return;
		}
		reading.current = first;
		const offset = pages.reduce((sum, page) => sum + page.rawCount, 0);
		setLaterBatches({ ...later, first, isLoading: true, error: null });
		runConnectorPixel(pixels.listFolders(offset, parentId), insightId)
			.then(parsePage)
			.then(
				(page) => ({ added: [page], error: null }),
				(error: unknown) => ({
					added: [],
					error: classifyConnectorError(error),
				}),
			)
			.then(({ added, error }) => {
				if (reading.current === first) reading.current = null;
				// a batch that comes back after the mailbox was read again
				// belongs to a listing that is gone
				setLaterBatches((current) =>
					current.first === first
						? {
								first,
								pages: [...current.pages, ...added],
								isLoading: false,
								error,
							}
						: current,
				);
			});
	};

	return {
		...query,
		data,
		folders:
			parentId === undefined
				? orderMailFolders(data ?? [], t("mail.inbox"))
				: (data ?? []),
		// a batch that holds nothing ends the listing whatever it says of
		// more: asking again would never stop
		more:
			last?.hasMore && last.rawCount > 0
				? { isLoading: later.isLoading, error: later.error, load }
				: undefined,
	};
};
