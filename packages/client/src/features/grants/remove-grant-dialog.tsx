import type { ComponentProps, ReactNode } from "react";
import { Alert, AlertDescription } from "@semoss/ui/alert";
import { Button } from "@semoss/ui/button";
import {
	Dialog,
	DialogContent,
	DialogDescription,
	DialogFooter,
	DialogHeader,
	DialogTitle,
} from "@semoss/ui/dialog";

/** Props for {@link RemoveGrantDialog}. */
export interface RemoveGrantDialogProps {
	/** What taking the permission away changes, naming who loses it */
	description: ReactNode;
	/** Why the last removal was refused, or null */
	error: string | null;
	/** Whether the removal is being saved, which keeps the dialog open */
	isRemoving: boolean;
	/** Takes the permission away */
	onConfirm: () => void;
	/** Closes the dialog without a change */
	onCancel: () => void;
	/** Where focus goes as the dialog closes; return an element to move it, `false` to leave it, `true` for the opener */
	finalFocus?: ComponentProps<typeof DialogContent>["finalFocus"];
}

/**
 * The confirmation before taking away a permission an engine or a project
 * gives. A refused removal shows in it, and it stays open while the removal
 * is saved. Render it only while a permission is picked.
 */
export const RemoveGrantDialog = ({
	description,
	error,
	isRemoving,
	onConfirm,
	onCancel,
	finalFocus,
}: RemoveGrantDialogProps) => (
	<Dialog
		open
		onOpenChange={(isOpen) => {
			if (!isOpen && !isRemoving) {
				onCancel();
			}
		}}
	>
		<DialogContent finalFocus={finalFocus}>
			<DialogHeader>
				<DialogTitle className="text-base leading-6 font-medium">
					Remove Access
				</DialogTitle>
				<DialogDescription>{description}</DialogDescription>
			</DialogHeader>
			{error ? (
				<Alert variant="destructive">
					<AlertDescription>{error}</AlertDescription>
				</Alert>
			) : null}
			<DialogFooter>
				<Button
					type="button"
					variant="outline"
					disabled={isRemoving}
					onClick={onCancel}
				>
					Cancel
				</Button>
				<Button
					type="button"
					variant="destructive"
					disabled={isRemoving}
					onClick={onConfirm}
				>
					{isRemoving ? "Removing..." : "Remove Access"}
				</Button>
			</DialogFooter>
		</DialogContent>
	</Dialog>
);
