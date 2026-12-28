import { type ReactNode, useState } from "react";
import { useTranslation } from "@semoss/i18n";
import { Button } from "@semoss/ui/button";
import {
	Dialog,
	DialogContent,
	DialogDescription,
	DialogFooter,
	DialogHeader,
	DialogTitle,
} from "@semoss/ui/dialog";

/** Props for the `AgentPickerDialog` component. */
export interface AgentPickerDialogProps<T extends readonly unknown[]> {
	/** Whether the dialog is open. */
	open: boolean;
	/** Called to close it; Cancel and dismissing drop the draft. */
	onOpenChange: (open: boolean) => void;
	/** Dialog title, such as "Toolboxes". */
	title: string;
	/** Sentence under the title that says what picking does. */
	description: string;
	/** Committed selection; seeds the draft each time the dialog opens. */
	value: T;
	/** Called with the draft when the user confirms. */
	onApply: (value: T) => void;
	/** Renders the catalog selector bound to the draft selection. */
	children: (draft: T, setDraft: (next: T) => void) => ReactNode;
}

/**
 * The agent form's catalog picker: 480px wide, the selector's search and checkbox rows in the
 * body, and "Done" naming how many are picked. Edits apply on "Done"; "Cancel" or dismissing
 * leaves the committed selection untouched. Shared by every attachment section and the Tools
 * section, so they all pick the same way.
 */
export const AgentPickerDialog = <T extends readonly unknown[]>({
	open,
	onOpenChange,
	title,
	description,
	value,
	onApply,
	children,
}: AgentPickerDialogProps<T>) => {
	const { t } = useTranslation("agent");
	const [draft, setDraft] = useState<T>(value);
	const [wasOpen, setWasOpen] = useState(open);

	// Seed the draft from the committed selection each time the dialog opens
	if (open !== wasOpen) {
		setWasOpen(open);
		if (open) setDraft(value);
	}

	return (
		<Dialog open={open} onOpenChange={onOpenChange}>
			<DialogContent className="h-155 gap-0 overflow-hidden p-0 sm:max-w-120">
				<DialogHeader className="gap-1 px-6 pe-12 pt-5 pb-3">
					<DialogTitle>{title}</DialogTitle>
					<DialogDescription>{description}</DialogDescription>
				</DialogHeader>
				<div className="flex min-h-0 flex-1 flex-col px-6 pb-2">
					{children(draft, setDraft)}
				</div>
				<DialogFooter className="px-6 pt-2 pb-6">
					<Button
						type="button"
						variant="outline"
						onClick={() => onOpenChange(false)}
					>
						{t("form.picker.cancel")}
					</Button>
					<Button
						type="button"
						onClick={() => {
							onApply(draft);
							onOpenChange(false);
						}}
					>
						{draft.length > 0
							? t("form.picker.doneCount", {
									count: draft.length,
								})
							: t("form.picker.done")}
					</Button>
				</DialogFooter>
			</DialogContent>
		</Dialog>
	);
};
