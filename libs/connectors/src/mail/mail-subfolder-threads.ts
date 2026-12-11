import { runConnectorPixel } from "../core/connector-pixel";
import { parseMailFolderPage } from "./mail.parsers";
import type { MailFolder } from "./mail.types";
import { MAIL_APPS } from "./mail-apps";
import {
	type MailListedThread,
	type MailPageOptions,
	type MailThreadListing,
	mailListedThreadKey,
	readMailThreads,
} from "./use-mail-pages";

/** Reads each page of direct children, including those beyond the open folder picker's pages. */
const readChildFolders = async (
	insightId: string,
	parentId: string,
	signal: AbortSignal,
): Promise<MailFolder[]> => {
	const children: MailFolder[] = [];
	let offset = 0;
	while (true) {
		signal.throwIfAborted();
		const raw = await runConnectorPixel(
			MAIL_APPS.microsoft.pixels.listFolders(offset, parentId),
			insightId,
		);
		signal.throwIfAborted();
		const page = parseMailFolderPage(raw, parentId);
		children.push(...page.folders);
		if (!page.hasMore) return children;
		offset += page.rawCount;
	}
};

const addThreads = (
	threads: Map<string, MailListedThread>,
	listing: MailThreadListing,
): void => {
	for (const thread of listing.threads) {
		const key = mailListedThreadKey(thread);
		if (!threads.has(key)) threads.set(key, thread);
	}
};

const readDescendants = async (
	insightId: string,
	options: Omit<MailPageOptions, "isGrouped" | "folder">,
	folders: readonly Pick<MailFolder, "id" | "childFolderCount">[],
	root: MailThreadListing,
	signal: AbortSignal,
): Promise<MailThreadListing> => {
	signal.throwIfAborted();
	const threads = new Map<string, MailListedThread>();
	addThreads(threads, root);
	let isCapped = root.isCapped;
	const visited = new Set(folders.map((folder) => folder.id));
	const parents = folders
		.filter((folder) => folder.childFolderCount !== 0)
		.map((folder) => folder.id);
	for (const parent of parents) {
		const children = await readChildFolders(insightId, parent, signal);
		for (const child of children) {
			if (visited.has(child.id)) continue;
			visited.add(child.id);
			if (child.childFolderCount !== 0) parents.push(child.id);
			const listing = await readMailThreads(
				insightId,
				{ ...options, folder: child.id },
				signal,
			);
			isCapped ||= listing.isCapped;
			addThreads(threads, listing);
		}
	}
	return { threads: [...threads.values()], isCapped };
};

/** Expand a folder using its current filters and a separate listing limit for each descendant. */
export const readMailThreadsWithSubfolders = (
	insightId: string,
	options: Omit<MailPageOptions, "isGrouped">,
	root: MailThreadListing,
	signal: AbortSignal,
): Promise<MailThreadListing> =>
	readDescendants(insightId, options, [{ id: options.folder }], root, signal);

/** Read whole checked Outlook folders and reuse their listings when the user includes subfolders. */
export const readCheckedMailFolders = async (
	insightId: string,
	folders: readonly MailFolder[],
	signal: AbortSignal,
): Promise<
	MailThreadListing & {
		readWithSubfolders?: (
			signal: AbortSignal,
		) => Promise<MailThreadListing>;
	}
> => {
	signal.throwIfAborted();
	const selected = [
		...new Map(folders.map((folder) => [folder.id, folder])).values(),
	];
	const options = {
		provider: "microsoft",
		search: "",
		unreadOnly: false,
	} as const;
	const threads = new Map<string, MailListedThread>();
	let isCapped = false;
	for (const folder of selected) {
		const listing = await readMailThreads(
			insightId,
			{ ...options, folder: folder.id },
			signal,
		);
		addThreads(threads, listing);
		isCapped ||= listing.isCapped;
	}
	const direct = { threads: [...threads.values()], isCapped };
	if (selected.some((folder) => folder.childFolderCount !== 0)) {
		return {
			...direct,
			readWithSubfolders: (signal) =>
				readDescendants(insightId, options, selected, direct, signal),
		};
	}
	return direct;
};
