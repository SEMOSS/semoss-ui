import type { ConnectorSavedFile } from "@semoss/connectors";
import { Button } from "@semoss/ui/button";
import {
	Dialog,
	DialogContent,
	DialogDescription,
	DialogFooter,
	DialogHeader,
	DialogTitle,
} from "@semoss/ui/dialog";
import { Progress } from "@semoss/ui/progress";
import { P } from "@semoss/ui/typography";
import type { TwinFolderAdd } from "./use-twin-folder-add";

interface TwinFolderAddDialogProps {
	/** The folder that waits for a go-ahead, and the run that goes through it. */
	folderAdd: TwinFolderAdd;
	/** Takes one conversation saved into the page's files; resolves to whether it is in. */
	onAdd: (file: ConnectorSavedFile) => Promise<boolean>;
	/** Who can read what is taken, as a sentence; left out where that cannot be said yet. */
	audience?: string;
}

/**
 * Asks before a whole Outlook folder is taken into a persona, saying how many
 * conversations that is and what each brings with it, then stays open as the
 * run's progress with a way to stop it. While it runs it cannot be dismissed,
 * so nothing else on the page starts in the middle of it.
 */
export function TwinFolderAddDialog({
	folderAdd,
	onAdd,
	audience,
}: TwinFolderAddDialogProps) {
	const { selection, progress, words, start, stop, cancel } = folderAdd;
	if (!selection) return null;
	const count = selection.threads.length;
	const isRunning = progress !== null;
	// a folder of the Online Archive: none of its mail is read as a conversation
	const isEachOnItsOwn = selection.threads.every(
		(thread) => "messageId" in thread,
	);
	return (
		<Dialog
			open
			onOpenChange={(isOpen) => {
				// Escape and an outside press must not stop a run that is under way
				if (!isOpen && !isRunning) cancel();
			}}
		>
			<DialogContent aria-busy={isRunning} showCloseButton={!isRunning}>
				<DialogHeader>
					<DialogTitle className="wrap-anywhere">
						{isRunning
							? `${words.doing} Conversations`
							: `${words.verb} ${count.toLocaleString()} ${count === 1 ? "Conversation" : "Conversations"} ${words.whereTitle}?`}
					</DialogTitle>
					<DialogDescription className="wrap-anywhere">
						{isRunning
							? `From "${selection.folderName}". Keep this page open until it is done.`
							: `Every conversation in "${selection.folderName}", as the list is searched and narrowed now.`}
					</DialogDescription>
				</DialogHeader>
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
				) : (
					<ul className="flex list-disc flex-col gap-1.5 ps-5 text-sm">
						{selection.held > 0 && (
							<li>
								{selection.held.toLocaleString()} more{" "}
								{selection.held === 1 ? "is" : "are"} already{" "}
								{words.held} and{" "}
								{selection.held === 1 ? "is" : "are"} skipped.
							</li>
						)}
						{selection.isCapped && (
							<li>
								The folder holds more than these. Narrow the
								list by sender or date to take the rest.
							</li>
						)}
						<li>
							{isEachOnItsOwn
								? "In the Online Archive each email is a conversation of its own: its replies in your other folders are not brought along."
								: "Each conversation is taken whole, with its emails in your other folders."}{" "}
							Subfolders are not included, and neither are
							attachments.
						</li>
						{audience && <li>{audience}</li>}
						<li>
							Each takes a few seconds. Keep this page open until
							it is done.
						</li>
					</ul>
				)}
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
								Cancel
							</Button>
							<Button
								type="button"
								onClick={() => void start(onAdd)}
							>
								{words.verb} {count.toLocaleString()}
							</Button>
						</>
					)}
				</DialogFooter>
			</DialogContent>
		</Dialog>
	);
}
