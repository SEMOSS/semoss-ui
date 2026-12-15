import { FilePlus2, Mail } from "lucide-react";
import {
	Button,
	Dialog,
	DialogContent,
	DialogDescription,
	DialogHeader,
	DialogTitle,
} from "@semoss/ui/next";
import type { EmailDraftEditor } from "@/features/connectors/api/email-draft-editor";

/** What the owner can attach a room file to. */
export type AttachTarget = EmailDraftEditor | "new";

interface AttachToDraftDialogProps {
	/** The room file being attached; none closes the dialog. */
	file: { path: string; name: string } | null;
	/** The editors this room holds, open or not. */
	drafts: readonly EmailDraftEditor[];
	onChoose: (target: AttachTarget) => void;
	onClose: () => void;
}

/** What to call a draft in the list: its subject, or the kind of email it is. */
function draftLabel(draft: EmailDraftEditor): string {
	const subject = draft.getSnapshot().values.subject.trim();
	if (subject) return subject;
	return draft.seed.mode === "reply"
		? "Reply draft"
		: draft.seed.mode === "forward"
			? "Forward draft"
			: "Untitled draft";
}

/** Ask which email draft a room file goes onto; nothing is attached until one is chosen. */
export function AttachToDraftDialog({
	file,
	drafts,
	onChoose,
	onClose,
}: AttachToDraftDialogProps) {
	// a sent email takes no more files
	const editable = drafts.filter((draft) => !draft.getSnapshot().isSent);
	return (
		<Dialog
			open={file !== null}
			onOpenChange={(open) => {
				if (!open) onClose();
			}}
		>
			<DialogContent className="sm:max-w-md">
				<DialogHeader>
					<DialogTitle>Attach to draft</DialogTitle>
					<DialogDescription>
						Choose the email draft that should get{" "}
						{file?.name ?? "this file"}. It is attached when you
						save the draft; nothing is sent.
					</DialogDescription>
				</DialogHeader>
				<ul className="flex flex-col gap-2" aria-label="Email drafts">
					{editable.map((draft) => (
						<li key={draft.seed.id}>
							<Button
								type="button"
								variant="outline"
								className="h-auto w-full justify-start gap-2 py-2 text-start whitespace-normal"
								onClick={() => onChoose(draft)}
							>
								<Mail aria-hidden="true" />
								<span className="min-w-0 wrap-anywhere">
									{draftLabel(draft)}
								</span>
							</Button>
						</li>
					))}
					<li>
						<Button
							type="button"
							variant="outline"
							className="w-full justify-start gap-2"
							onClick={() => onChoose("new")}
						>
							<FilePlus2 aria-hidden="true" />
							New draft
						</Button>
					</li>
				</ul>
			</DialogContent>
		</Dialog>
	);
}
