import { useEffect, useRef, useState } from "react";
import {
	type ConnectorSavedFile,
	classifyConnectorError,
	type MailListedThread,
	type MailSelectAll,
	microsoftItemKey,
	saveMicrosoftItem,
} from "@semoss/connectors";
import { useInsight } from "@semoss/sdk/react";
import { toast } from "@semoss/ui/toast";

/** A whole Outlook folder, waiting for its owner's go-ahead. */
export interface TwinFolderSelection {
	/** The folder's name as the mailbox shows it. */
	folderName: string;
	/**
	 * The conversations a go-ahead takes: the folder's, without the ones already held. In a folder of
	 * the Online Archive each is one email, since mail there is not put together into conversations.
	 */
	threads: MailListedThread[];
	/** How many of the folder's conversations were left out for being held already. */
	held: number;
	/** Whether the folder holds more conversations than were read. */
	isCapped: boolean;
}

/** How far a run is. */
export interface TwinFolderProgress {
	/** How many conversations it has been through. */
	done: number;
	total: number;
	/** How many of those could not be taken. */
	failed: number;
	/** Whether its owner asked it to stop: the conversation on its way is the last. */
	isStopping: boolean;
}

/**
 * How a run is worded. A persona that exists takes a copy of each conversation
 * at once; for one being created, each is chosen and copied when it is made.
 */
export const folderAddWords = (isNew: boolean) =>
	isNew
		? {
				verb: "Choose",
				doing: "Choosing",
				done: "Chose",
				where: "for the new persona",
				whereTitle: "for the New Persona",
				held: "chosen",
				after: " They are added when the new persona is created.",
			}
		: {
				verb: "Add",
				doing: "Adding",
				done: "Added",
				where: "to this persona",
				whereTitle: "to This Persona",
				held: "in this persona",
				after: "",
			};

const conversations = (count: number): string =>
	`${count.toLocaleString()} ${count === 1 ? "conversation" : "conversations"}`;

/** What a conversation's saved file is known by, as its mail viewer knows it; an email that belongs to none is known by itself. */
const keyOf = (thread: MailListedThread): string =>
	microsoftItemKey({ kind: "email", ...thread });

interface TwinFolderAddOptions {
	/** Whether the persona is still being created, so a conversation is chosen for it and not copied yet. */
	isNew?: boolean;
	/** Told once a run that took something is over, however it ended. */
	onAdded?: () => void;
}

/** What {@link useTwinFolderAdd} returns. */
export interface TwinFolderAdd {
	/** The folder that waits for a go-ahead, or that a run is going through; null when none does. */
	selection: TwinFolderSelection | null;
	/** How far the run is; null until one starts. */
	progress: TwinFolderProgress | null;
	/** How this host's runs are worded. */
	words: ReturnType<typeof folderAddWords>;
	/**
	 * Take what the mail viewer's Select All handed over. It then waits for a
	 * go-ahead, unless the host holds all of it already.
	 *
	 * @param isHeld - Whether the host holds a conversation, by its saved file's key.
	 */
	offer: (found: MailSelectAll, isHeld: (itemKey: string) => boolean) => void;
	/**
	 * Go through the folder that waits, one conversation after another.
	 *
	 * @param add - Takes a conversation saved into the page's files: copies it in, or chooses it. It
	 * resolves to whether it is in, and says nothing of it itself: the run reports once, at its end.
	 */
	start: (
		add: (file: ConnectorSavedFile) => Promise<boolean>,
	) => Promise<void>;
	/** End the run after the conversation that is on its way. */
	stop: () => void;
	/** Let go of the folder that waits. Nothing happens while a run is going. */
	cancel: () => void;
}

/**
 * Add a whole Outlook folder to a persona: the conversations the mail viewer's
 * Select All hands over wait for the owner's go-ahead, then each is saved as
 * its viewer saves it and taken as a single pick is. The run says how far it
 * is, can be stopped, ends when the page goes away or the Microsoft sign-in is
 * lost, and reports once.
 */
// shortcut: one conversation at a time, in this browser, where a thread's text is built: a few seconds
// each, so a folder of hundreds takes many minutes with the page open; import on the server to go faster
export function useTwinFolderAdd({
	isNew = false,
	onAdded,
}: TwinFolderAddOptions = {}): TwinFolderAdd {
	const { insightId } = useInsight();
	const [selection, setSelection] = useState<TwinFolderSelection | null>(
		null,
	);
	const [progress, setProgress] = useState<TwinFolderProgress | null>(null);
	// read by the run between two conversations: its owner's Stop, or the page going away
	const isStopped = useRef(false);
	useEffect(
		() => () => {
			isStopped.current = true;
		},
		[],
	);
	const words = folderAddWords(isNew);

	const offer: TwinFolderAdd["offer"] = (found, isHeld) => {
		if (progress) return;
		const threads = found.threads.filter(
			(thread) => !isHeld(keyOf(thread)),
		);
		if (threads.length === 0) {
			toast.add({
				type: "info",
				title:
					found.threads.length === 0
						? `"${found.folderName}" holds no conversations to take.`
						: `Every conversation in "${found.folderName}" is already ${words.held}.`,
			});
			return;
		}
		setSelection({
			folderName: found.folderName,
			threads,
			held: found.threads.length - threads.length,
			isCapped: found.isCapped,
		});
	};

	const start: TwinFolderAdd["start"] = async (add) => {
		if (!selection || progress) return;
		const { threads } = selection;
		isStopped.current = false;
		let done = 0;
		let added = 0;
		let failed = 0;
		let needsSignIn = false;
		for (const thread of threads) {
			if (isStopped.current) break;
			// replaced whole, keeping only whether a stop was asked for meanwhile
			setProgress((current) => ({
				done,
				total: threads.length,
				failed,
				isStopping: current?.isStopping ?? false,
			}));
			try {
				const file = await saveMicrosoftItem(insightId, {
					kind: "email",
					...thread,
				});
				if (await add(file)) added += 1;
				else failed += 1;
			} catch (cause) {
				// without a sign-in none of the rest can be read either
				if (classifyConnectorError(cause).kind === "signIn") {
					needsSignIn = true;
					break;
				}
				failed += 1;
			}
			done += 1;
		}
		setProgress(null);
		setSelection(null);
		if (added > 0) onAdded?.();
		const notes = [
			done < threads.length &&
				!needsSignIn &&
				`Stopped after ${done.toLocaleString()} of ${threads.length.toLocaleString()}.`,
			failed > 0 && `${conversations(failed)} could not be taken.`,
		]
			.filter(Boolean)
			.join(" ");
		const summary = `${words.done} ${conversations(added)} ${words.where}.`;
		if (needsSignIn)
			toast.add({
				type: "error",
				title: "Sign in to Microsoft 365 to go on.",
				description: `${summary} The rest of the folder was not read.`,
			});
		else if (added === 0 && failed > 0)
			toast.add({
				type: "error",
				title: `Could not take the conversations ${words.where}.`,
				description: notes,
			});
		else
			toast.add({
				type: "success",
				title: `${summary}${added > 0 ? words.after : ""}`,
				description: notes || undefined,
			});
	};

	return {
		selection,
		progress,
		words,
		offer,
		start,
		stop: () => {
			isStopped.current = true;
			setProgress(
				(current) => current && { ...current, isStopping: true },
			);
		},
		cancel: () => {
			if (!progress) setSelection(null);
		},
	};
}
