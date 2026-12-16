import { useEffect, useRef, useState } from "react";
import {
	type ConnectorErrorInfo,
	type ConnectorSavedFile,
	classifyConnectorError,
	type MailSelectAll,
	type MailThreadListing,
	type MicrosoftItemRef,
	microsoftItemKey,
	saveMicrosoftItem,
	type TeamsFilesSelectAll,
} from "@semoss/connectors";
import { useTranslation } from "@semoss/i18n";
import { useInsight } from "@semoss/sdk/react";
import { toast } from "@semoss/ui/toast";

/** Items ready to save, with the scope and exclusions the owner needs to review. */
export type TwinFolderSelection = {
	folderName: string;
	held: number;
} & (
	| {
			scope: "mail";
			items: Extract<MicrosoftItemRef, { kind: "email" }>[];
			wholeFolders?: boolean;
			isCapped: boolean;
	  }
	| {
			scope: TeamsFilesSelectAll["scope"];
			items: Extract<MicrosoftItemRef, { kind: "teams-files" }>[];
			skipped: number;
	  }
);

interface FolderOffer {
	folder: TwinFolderSelection;
	readWithSubfolders?: (signal: AbortSignal) => Promise<TwinFolderSelection>;
}

type FolderPreview =
	| { status: "loading" }
	| { status: "error"; error: ConnectorErrorInfo }
	| { status: "ready"; selection: TwinFolderSelection };

/** How far a run is. */
export interface TwinFolderProgress {
	/** How many items it has been through. */
	done: number;
	total: number;
	/** How many of those could not be taken. */
	failed: number;
	/** Whether the owner asked to stop after the current item. */
	isStopping: boolean;
}

/**
 * How a run is worded. A persona that exists takes a copy of each item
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

interface TwinFolderAddOptions {
	/** Whether the persona is still being created, so items are staged until creation. */
	isNew?: boolean;
	/** Told once a run that took something is over, however it ended. */
	onAdded?: () => void;
}

/** What {@link useTwinFolderAdd} returns. */
export interface TwinFolderAdd {
	/** The folder that waits for a go-ahead, or that a run is going through; null when none does. */
	selection: TwinFolderSelection | null;
	/** Whether Outlook can look for conversations below the selected folder. */
	canIncludeSubfolders: boolean;
	/** The recursive preview. Teams always includes descendants, Outlook lets the owner opt in. */
	preview: FolderPreview | null;
	/** Preview the requested scope before anything is saved. */
	setIncludeSubfolders: (include: boolean) => Promise<void>;
	/** How far the run is; null until one starts. */
	progress: TwinFolderProgress | null;
	/** New personas stage files for creation instead of copying them now. */
	isNew: boolean;
	/** Wording for Outlook batches. */
	words: ReturnType<typeof folderAddWords>;
	/** Preview a viewer's selection, skipping items the host already holds by key. */
	offer: (
		found: MailSelectAll | TeamsFilesSelectAll,
		isHeld: (itemKey: string) => boolean,
	) => void;
	/**
	 * Go through the folder that waits, one item after another.
	 *
	 * @param add - Takes an item saved into the page's files: copies it in, or chooses it. It
	 * resolves to whether it is in, and says nothing of one that is: the run reports once, at its end.
	 */
	start: (
		add: (file: ConnectorSavedFile) => Promise<boolean>,
	) => Promise<void>;
	/** End the run after the current item. */
	stop: () => void;
	/** Let go of the folder that waits. Nothing happens while a run is going. */
	cancel: () => void;
}

/**
 * Preview Outlook conversations or Teams files, then save the confirmed items
 * in order so same-named files get distinct copies. Stop on sign-out or when
 * the owner leaves, and report once for the batch.
 */
export function useTwinFolderAdd({
	isNew = false,
	onAdded,
}: TwinFolderAddOptions = {}): TwinFolderAdd {
	const { insightId } = useInsight();
	const { t } = useTranslation("connectors");
	const [offered, setOffered] = useState<FolderOffer | null>(null);
	const [preview, setPreview] = useState<FolderPreview | null>(null);
	const previewRead = useRef<AbortController | null>(null);
	const selection =
		preview?.status === "ready"
			? preview.selection
			: (offered?.folder ?? null);
	const [progress, setProgress] = useState<TwinFolderProgress | null>(null);
	// Checked between saves so Stop allows the item already in progress to finish.
	const isStopped = useRef(false);
	useEffect(
		() => () => {
			isStopped.current = true;
			previewRead.current?.abort();
		},
		[],
	);
	const words = folderAddWords(isNew);

	const readPreview = async (read: FolderOffer["readWithSubfolders"]) => {
		if (progress) return;
		previewRead.current?.abort();
		if (!read) {
			setPreview(null);
			return;
		}
		const controller = new AbortController();
		previewRead.current = controller;
		setPreview({ status: "loading" });
		try {
			const selection = await read(controller.signal);
			if (!controller.signal.aborted)
				setPreview({ status: "ready", selection });
		} catch (cause) {
			if (!controller.signal.aborted)
				setPreview({
					status: "error",
					error: classifyConnectorError(cause),
				});
		}
	};

	const offer: TwinFolderAdd["offer"] = (found, isHeld) => {
		if (progress) return;
		const isNewItem = (item: MicrosoftItemRef) =>
			!isHeld(microsoftItemKey(item));
		if ("readFiles" in found) {
			const folder: TwinFolderSelection = {
				scope: found.scope,
				folderName: found.location,
				items: [],
				held: 0,
				skipped: 0,
			};
			const readWithSubfolders = async (signal: AbortSignal) => {
				const { files, skipped } = await found.readFiles(signal);
				const items = files.filter(isNewItem);
				return {
					...folder,
					items,
					held: files.length - items.length,
					skipped,
				};
			};
			setOffered({ folder, readWithSubfolders });
			void readPreview(readWithSubfolders);
			return;
		}
		void readPreview(undefined);
		const mailSelection = (
			listing: MailThreadListing,
		): TwinFolderSelection => {
			const items = listing.threads
				.map((thread) => ({ kind: "email" as const, ...thread }))
				.filter(isNewItem);
			return {
				scope: "mail",
				folderName: found.folderName,
				wholeFolders: found.wholeFolders,
				items,
				held: listing.threads.length - items.length,
				isCapped: listing.isCapped,
			};
		};
		const folder = mailSelection(found);
		const { readWithSubfolders } = found;
		if (!folder.items.length && !readWithSubfolders) {
			setOffered(null);
			toast.add({
				type: "info",
				title:
					found.threads.length === 0
						? `"${found.folderName}" holds no conversations to take.`
						: `Every conversation in "${found.folderName}" is already ${words.held}.`,
			});
			return;
		}
		setOffered({
			folder,
			readWithSubfolders:
				readWithSubfolders &&
				(async (signal) =>
					mailSelection(await readWithSubfolders(signal))),
		});
	};

	const start: TwinFolderAdd["start"] = async (add) => {
		if (
			!selection?.items.length ||
			progress ||
			(preview && preview.status !== "ready")
		)
			return;
		const { items } = selection;
		isStopped.current = false;
		let done = 0;
		let added = 0;
		let failed = 0;
		let needsSignIn = false;
		for (const item of items) {
			if (isStopped.current) break;
			// replaced whole, keeping only whether a stop was asked for meanwhile
			setProgress((current) => ({
				done,
				total: items.length,
				failed,
				isStopping: current?.isStopping ?? false,
			}));
			try {
				const file = await saveMicrosoftItem(insightId, item);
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
		setOffered(null);
		setPreview(null);
		if (added > 0) onAdded?.();
		const isMail = selection.scope === "mail";
		const summary = isMail
			? `${words.done} ${conversations(added)} ${words.where}.`
			: t(
					isNew
						? "workspace:personaTeams.chose"
						: "workspace:personaTeams.added",
					{
						files: t("teams.fileCount", { count: added }),
					},
				);
		const notes = [
			done < items.length &&
				!needsSignIn &&
				`Stopped after ${done.toLocaleString()} of ${items.length.toLocaleString()}.`,
			failed > 0 &&
				(isMail
					? `${conversations(failed)} could not be taken.`
					: t("workspace:personaTeams.failed", {
							files: t("teams.fileCount", { count: failed }),
						})),
		]
			.filter(Boolean)
			.join(" ");
		if (needsSignIn)
			toast.add({
				type: "error",
				title: "Sign in to Microsoft 365 to go on.",
				description: `${summary} The rest of the folder was not read.`,
			});
		else if (added === 0 && failed > 0)
			toast.add({
				type: "error",
				title: isMail
					? `Could not take the conversations ${words.where}.`
					: t("teams.filesFailed"),
				description: notes,
			});
		else
			toast.add({
				type: "success",
				title: `${summary}${isMail && added > 0 ? words.after : ""}`,
				description: notes || undefined,
			});
	};

	return {
		selection,
		canIncludeSubfolders:
			selection?.scope === "mail" && !!offered?.readWithSubfolders,
		preview,
		setIncludeSubfolders: (include) =>
			readPreview(include ? offered?.readWithSubfolders : undefined),
		progress,
		isNew,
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
			if (progress) return;
			previewRead.current?.abort();
			setOffered(null);
			setPreview(null);
		},
	};
}
