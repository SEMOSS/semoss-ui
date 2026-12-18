import { useId, useRef } from "react";
import type { ConnectorSavedFile } from "@semoss/connectors";
import { useTranslation } from "@semoss/i18n";
import {
	Alert,
	AlertDescription,
	AlertTitle,
	Button,
	Checkbox,
	Dialog,
	DialogContent,
	DialogDescription,
	DialogFooter,
	DialogHeader,
	DialogTitle,
	Label,
	P,
	Progress,
	Spinner,
} from "@semoss/ui/next";
import type { TwinStorage } from "./api/digital-twin";
import { TwinStorageMeter } from "./twin-storage-meter";
import type { TwinFolderAdd } from "./use-twin-folder-add";

interface TwinFolderAddDialogProps {
	/** The folder that waits for a go-ahead, and the run that goes through it. */
	folderAdd: TwinFolderAdd;
	/** Takes one item saved into the page's files; resolves to whether it is in. */
	onAdd: (file: ConnectorSavedFile) => Promise<boolean>;
	/** Who can read what is taken, as a sentence; left out where that cannot be said yet. */
	audience?: string;
	/** How full the persona is, kept up as the run goes; omitted during creation. */
	storage?: TwinStorage;
}

/**
 * Reviews a Teams selection or an Outlook folder before saving. Teams includes
 * all subfolders automatically. Once confirmed the dialog shows the
 * run's progress with a way to stop it. While it runs it cannot be dismissed,
 * so nothing else on the page starts in the middle of it.
 */
export function TwinFolderAddDialog({
	folderAdd,
	onAdd,
	audience,
	storage,
}: TwinFolderAddDialogProps) {
	const { t } = useTranslation("connectors");
	const includeId = useId();
	const previousFocus = useRef<HTMLElement | null>(null);
	const {
		selection,
		preview,
		setIncludeSubfolders,
		progress,
		isNew,
		words,
		start,
		stop,
		cancel,
	} = folderAdd;
	if (!selection) return null;
	const count = selection.items.length;
	const hasPreview = !preview || preview.status === "ready";
	const isMail = selection.scope === "mail";
	const isRunning = progress !== null;
	const { folderName, held } = selection;
	let title: string;
	let description: string;
	let heldText: string;
	let conversationScope: string;
	if (isMail) {
		const label =
			hasPreview && count > 0
				? `${count.toLocaleString()} ${count === 1 ? "Conversation" : "Conversations"}`
				: "Conversations";
		title = isRunning
			? `${words.doing} Conversations`
			: `${words.verb} ${label} ${words.whereTitle}?`;
		if (isRunning) {
			description = `From "${folderName}". Keep this page open until it is done.`;
		} else if (selection.wholeFolders) {
			description = t(
				preview
					? "mail.wholeFoldersWithSubfolders"
					: "mail.wholeFoldersScope",
				{ folders: folderName },
			);
		} else {
			description = preview
				? t("mail.subfolderScope", { folder: folderName })
				: `Every conversation in "${folderName}", as the list is searched and narrowed now.`;
		}
		const are = held === 1 ? "is" : "are";
		heldText = `${held.toLocaleString()} more ${are} already ${words.held} and ${are} skipped.`;
		const standalone = selection.items.filter(
			(thread) => "messageId" in thread,
		).length;
		conversationScope =
			standalone === count
				? "In the Online Archive each email is a conversation of its own: its replies in your other folders are not brought along."
				: standalone > 0
					? t("mail.mixedConversationScope")
					: "Each conversation is taken whole, with its emails in your other folders.";
	} else {
		const files =
			count > 0 ? t("teams.fileTitle", { count }) : t("teams.filesLabel");
		title = isRunning
			? t(
					isNew
						? "workspace:personaTeams.choosing"
						: "workspace:personaTeams.adding",
				)
			: t(
					isNew
						? "workspace:personaTeams.chooseTitle"
						: "workspace:personaTeams.addTitle",
					{ files },
				);
		description = t(
			isRunning
				? "workspace:personaTeams.copyingFrom"
				: `teams.${selection.scope}Scope`,
			{ location: folderName },
		);
		heldText = t(
			isNew
				? "workspace:personaTeams.skippedChosen"
				: "workspace:personaTeams.skipped",
			{
				files: t("teams.fileCount", { count: held }),
			},
		);
	}
	return (
		<Dialog
			open
			onOpenChange={(isOpen) => {
				if (!isOpen) cancel();
			}}
		>
			<DialogContent
				aria-busy={isRunning}
				onOpenAutoFocus={() => {
					const active = document.activeElement;
					previousFocus.current =
						active instanceof HTMLElement ? active : null;
				}}
				onCloseAutoFocus={(event) => {
					if (previousFocus.current?.isConnected) {
						event.preventDefault();
						previousFocus.current.focus();
					}
				}}
				showCloseButton={!isRunning}
				onEscapeKeyDown={(event) => {
					if (isRunning) event.preventDefault();
				}}
				onInteractOutside={(event) => {
					if (isRunning) event.preventDefault();
				}}
			>
				<DialogHeader>
					<DialogTitle className="wrap-anywhere" aria-live="polite">
						{title}
					</DialogTitle>
					<DialogDescription className="max-h-24 overflow-y-auto wrap-anywhere">
						{description}
					</DialogDescription>
				</DialogHeader>
				{!isRunning && folderAdd.canIncludeSubfolders && (
					<Label
						htmlFor={includeId}
						className="flex cursor-pointer items-center gap-2"
					>
						<Checkbox
							id={includeId}
							checked={preview !== null}
							onCheckedChange={(checked) =>
								void setIncludeSubfolders(checked === true)
							}
						/>
						{t("mail.includeSubfolders")}
					</Label>
				)}
				{progress ? (
					<div className="flex flex-col gap-2">
						<Progress
							value={(progress.done / progress.total) * 100}
							aria-label="How far it is"
						/>
						{/* not announced as it changes: the bar says how far, and the run reports once at its end */}
						<P className="text-sm tabular-nums">
							{progress.done.toLocaleString()} of{" "}
							{progress.total.toLocaleString()}
							{progress.failed > 0 &&
								` · ${progress.failed.toLocaleString()} could not be taken`}
						</P>
					</div>
				) : preview?.status === "loading" ? (
					<output className="text-muted-foreground flex items-center gap-2 text-sm">
						<Spinner aria-hidden="true" />
						{t(
							isMail
								? "mail.readingSubfolders"
								: "teams.readingFiles",
						)}
					</output>
				) : preview?.status === "error" ? (
					<Alert variant="destructive">
						<AlertTitle>
							{t(
								isMail
									? "mail.subfoldersLoadError"
									: "teams.filesLoadError",
							)}
						</AlertTitle>
						<AlertDescription>
							{t(`errors.${preview.error.kind}`, {
								message: preview.error.message,
							})}
							<Button
								type="button"
								size="sm"
								variant="outline"
								onClick={() => void setIncludeSubfolders(true)}
							>
								{t("common.retry")}
							</Button>
						</AlertDescription>
					</Alert>
				) : (
					<ul className="flex list-disc flex-col gap-1.5 ps-5 text-sm">
						{count === 0 && (
							<li>
								{t(
									isMail
										? "mail.noNewConversations"
										: "teams.noNewFiles",
								)}
							</li>
						)}
						{!isMail && selection.skipped > 0 && (
							<li>{t("teams.skippedItems")}</li>
						)}
						{held > 0 && <li>{heldText}</li>}
						{isMail && selection.isCapped && (
							<li>
								{selection.wholeFolders
									? t("mail.wholeFoldersLimit")
									: preview
										? t("mail.subfolderLimit")
										: "The folder holds more than these. Narrow the list by sender or date to take the rest."}
							</li>
						)}
						{isMail && count > 0 && (
							<li>
								{conversationScope}{" "}
								{t("mail.attachmentsExcluded")}
							</li>
						)}
						{audience && <li>{audience}</li>}
						{count > 0 && (
							<li>
								{isMail
									? "Each takes a few seconds. Keep this page open until it is done."
									: t("workspace:personaTeams.keepOpen")}
							</li>
						)}
					</ul>
				)}
				{/* the page's own is behind this window: how much room is left before a go-ahead, and how it fills as the run goes */}
				{storage && <TwinStorageMeter storage={storage} />}
				<DialogFooter>
					{progress ? (
						<Button
							type="button"
							variant="outline"
							disabled={progress.isStopping}
							onClick={stop}
						>
							{progress.isStopping ? "Stopping…" : "Stop"}
						</Button>
					) : (
						<>
							<Button
								type="button"
								variant="outline"
								onClick={cancel}
							>
								{t("common:buttons.cancel")}
							</Button>
							<Button
								type="button"
								disabled={!hasPreview || count === 0}
								onClick={() => void start(onAdd)}
							>
								{isMail
									? words.verb
									: t(
											isNew
												? "workspace:personaTeams.choose"
												: "workspace:personaTeams.add",
										)}
								{hasPreview && ` ${count.toLocaleString()}`}
							</Button>
						</>
					)}
				</DialogFooter>
			</DialogContent>
		</Dialog>
	);
}
