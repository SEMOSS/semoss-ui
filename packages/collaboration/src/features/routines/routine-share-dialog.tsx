import { useCallback, useId, useState } from "react";
import { useInsight } from "@semoss/sdk/react";
import { MembersTable } from "@semoss/shared";
import { Checkbox } from "@semoss/ui/checkbox";
import {
	Dialog,
	DialogContent,
	DialogDescription,
	DialogHeader,
	DialogTitle,
} from "@semoss/ui/dialog";
import {
	Field,
	FieldContent,
	FieldDescription,
	FieldLabel,
} from "@semoss/ui/field";
import { toast } from "@semoss/ui/toast";
import { P } from "@semoss/ui/typography";
import { type RoutineShares, shareRoutine } from "./api/routine-shares";
import { useRoutineShareSource } from "./use-routine-share-source";

// how many document names the box lists before it counts the rest
const NAMED_DOCUMENTS = 3;

interface RoutineShareDialogProps {
	/** The owner's routine. */
	routine: { id: string; name: string };
	/** Closes the window. */
	onClose: () => void;
}

/**
 * Who one of the owner's routines is shared with, and whether its reference
 * documents go along. Every change is saved as it is made, so there is nothing
 * to confirm on the way out.
 */
export function RoutineShareDialog({
	routine,
	onClose,
}: RoutineShareDialogProps) {
	const { actions } = useInsight();
	const documentsId = useId();
	// what the server holds; null until the list is first read
	const [shares, setShares] = useState<RoutineShares | null>(null);
	const [isIncluded, setIsIncluded] = useState(false);
	const [isSaving, setIsSaving] = useState(false);
	const onShares = useCallback((found: RoutineShares) => {
		setShares(found);
		// the server keeps the answer with the people; with nobody named yet the box stays as the owner left it
		if (found.people.length > 0) setIsIncluded(found.documents);
	}, []);
	const source = useRoutineShareSource(routine.id, {
		documents: isIncluded,
		onShares,
	});
	const names = shares?.documentNames ?? [];
	const isShared = (shares?.people.length ?? 0) > 0;

	const handleInclude = async (checked: boolean): Promise<void> => {
		setIsIncluded(checked);
		// with nobody named yet, it is sent with the first people added
		if (!isShared) return;
		setIsSaving(true);
		try {
			setShares(
				await shareRoutine(actions, routine.id, { documents: checked }),
			);
		} catch (cause) {
			setIsIncluded(!checked);
			toast.add({
				type: "error",
				title:
					cause instanceof Error
						? cause.message
						: "Could not change this. Try again.",
			});
		} finally {
			setIsSaving(false);
		}
	};

	return (
		<Dialog
			open
			onOpenChange={(open) => {
				if (!open) onClose();
			}}
		>
			{/* wide enough that the people table keeps its remove button in view beside a long email */}
			<DialogContent className="sm:max-w-4xl">
				<DialogHeader>
					<DialogTitle className="wrap-anywhere">
						Share {routine.name}
					</DialogTitle>
					<DialogDescription>
						The people you name can each add this routine as their
						own. Theirs runs as them, on their own mail and
						calendar, and its results go only to them.
					</DialogDescription>
				</DialogHeader>
				<Field orientation="horizontal" className="items-start">
					<Checkbox
						id={documentsId}
						checked={isIncluded && names.length > 0}
						disabled={!shares || names.length === 0 || isSaving}
						aria-describedby={`${documentsId}-hint`}
						onCheckedChange={(next) =>
							void handleInclude(next === true)
						}
					/>
					<FieldContent className="min-w-0">
						<FieldLabel htmlFor={documentsId}>
							Include its reference documents
						</FieldLabel>
						<FieldDescription
							id={`${documentsId}-hint`}
							className="wrap-anywhere"
						>
							{!shares
								? "Checking its documents…"
								: names.length === 0
									? "This routine has no reference documents. Add them in Setup to share them."
									: `Each person gets their own copy of ${names
											.slice(0, NAMED_DOCUMENTS)
											.join(
												", ",
											)}${names.length > NAMED_DOCUMENTS ? ` and ${names.length - NAMED_DOCUMENTS} more` : ""}.`}
						</FieldDescription>
					</FieldContent>
				</Field>
				<MembersTable source={source} />
				<P className="text-muted-foreground text-sm">
					Until someone adds it, they see the task as you last saved
					it. A copy they already made stays theirs and does not
					change.
				</P>
			</DialogContent>
		</Dialog>
	);
}
