import { Plus } from "lucide-react";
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
import { ImportFormEmpty, ImportFormSection } from "../import";
import {
	AgentResourceList,
	type AgentResourceListItem,
} from "./agent-resource-list";

/** Lets a shared selector's list presentation fill the picker dialog body. */
export const EMBEDDED_SELECTOR_CLASS_NAME = "min-h-0 flex-1";

/** Props for the `AgentAttachmentSection` component. */
export interface AgentAttachmentSectionProps<T extends readonly unknown[]> {
	/** Section heading. */
	title: string;
	/** One-line summary under the heading. */
	description: string;
	/** Rows attached so far. */
	items: AgentResourceListItem[];
	/** Title of the empty state, such as "No toolboxes yet". */
	emptyLabel: string;
	/** Sentence under the empty state's title on what attaching one does. */
	emptyDescription?: string;
	/** Icon for the empty state's media tile. */
	emptyIcon: ReactNode;
	/** Label for the add button. */
	addLabel: string;
	/** Removes an attached row. */
	onRemove: (id: string) => void;
	/** Locks the add button while the form is saving. */
	disabled?: boolean;
	/** Sentence in the picker dialog that says what picking does. */
	pickerDescription: string;
	/** Committed selection; seeds the picker's draft each time it opens. Its length is the "Done" count. */
	value: T;
	/** Called with the draft when the user confirms the picker. */
	onApply: (value: T) => void;
	/** Renders the catalog selector bound to the picker's draft selection. */
	children: (draft: T, setDraft: (next: T) => void) => ReactNode;
}

/**
 * One attachment section of the agent form (knowledge, toolboxes, skills, prompts, subagents) on
 * the shared glass section: the attached rows, an empty state with the add button when there are
 * none, and the add button in the header once there are. Every attachment reads and adds the same
 * way, so adding one is never a small button under plain text. It also owns the picker dialog, so
 * each field supplies only its selector. Edits apply on "Done"; "Cancel" or dismissing leaves the
 * committed selection untouched. The dialog is the board's picker: 480px wide, the selector's
 * search and checkbox rows in the body, and "Done" naming how many are picked.
 */
export const AgentAttachmentSection = <T extends readonly unknown[]>({
	title,
	description,
	items,
	emptyLabel,
	emptyDescription,
	emptyIcon,
	addLabel,
	onRemove,
	disabled,
	pickerDescription,
	value,
	onApply,
	children,
}: AgentAttachmentSectionProps<T>) => {
	const { t } = useTranslation("agent");
	const [open, setOpen] = useState(false);
	const [draft, setDraft] = useState<T>(value);

	// Seed the draft from the committed selection on each open; Cancel or dismissing drops it
	const handleOpenChange = (next: boolean) => {
		if (next) setDraft(value);
		setOpen(next);
	};

	const addButton = (
		<Button
			type="button"
			variant="secondary"
			size="sm"
			disabled={disabled}
			onClick={() => handleOpenChange(true)}
		>
			<Plus aria-hidden="true" />
			{addLabel}
		</Button>
	);

	return (
		<ImportFormSection
			title={title}
			description={description}
			action={items.length > 0 ? addButton : undefined}
		>
			{items.length > 0 ? (
				<AgentResourceList
					emptyLabel={emptyLabel}
					items={items}
					onRemove={onRemove}
				/>
			) : (
				<ImportFormEmpty
					icon={emptyIcon}
					title={emptyLabel}
					description={emptyDescription}
					action={addButton}
				/>
			)}
			<Dialog open={open && !disabled} onOpenChange={handleOpenChange}>
				<DialogContent className="h-155 gap-0 overflow-hidden p-0 sm:max-w-120">
					<DialogHeader className="gap-1 px-6 pe-12 pt-5 pb-3">
						<DialogTitle>{title}</DialogTitle>
						<DialogDescription>
							{pickerDescription}
						</DialogDescription>
					</DialogHeader>
					<div className="flex min-h-0 flex-1 flex-col px-6 pb-2">
						{children(draft, setDraft)}
					</div>
					<DialogFooter className="px-6 pt-2 pb-6">
						<Button
							type="button"
							variant="outline"
							onClick={() => setOpen(false)}
						>
							{t("form.picker.cancel")}
						</Button>
						<Button
							type="button"
							onClick={() => {
								onApply(draft);
								setOpen(false);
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
		</ImportFormSection>
	);
};
