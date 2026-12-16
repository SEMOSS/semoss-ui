import { Button } from "@semoss/ui/button";
import {
	Dialog,
	DialogContent,
	DialogDescription,
	DialogFooter,
	DialogHeader,
	DialogTitle,
} from "@semoss/ui/dialog";
import { Spinner } from "@semoss/ui/spinner";

interface DeleteEntityDialogProps {
	/** Controls whether the dialog is visible. */
	open: boolean;
	/** Called when the dialog open state changes. */
	onOpenChange: (open: boolean) => void;
	/** Display label for the entity being deleted (for example, App or Insight). */
	entityLabel: string;
	/** Human-readable name of the entity to show in the confirmation details. */
	entityName: string;
	/** Identifier of the entity to show in the confirmation details. */
	entityId: string;
	/** Invoked when the user confirms deletion. */
	onConfirm: () => void;
	/** Disables actions and shows loading UI while deletion is in progress. */
	isLoading?: boolean;
	/** Optional test id for the cancel button. */
	cancelButtonTestId?: string;
	/** Optional test id for the confirm/delete button. */
	confirmButtonTestId?: string;
}

export const DeleteEntityDialog = (props: DeleteEntityDialogProps) => {
	const {
		open,
		onOpenChange,
		entityLabel,
		entityName,
		entityId,
		onConfirm,
		isLoading = false,
		cancelButtonTestId,
		confirmButtonTestId,
	} = props;

	return (
		<Dialog open={open} onOpenChange={onOpenChange}>
			<DialogContent>
				<DialogHeader>
					<DialogTitle className="text-base leading-6 font-medium">
						Delete {entityLabel}
					</DialogTitle>
					<DialogDescription>
						Are you sure you want to delete this{" "}
						{entityLabel.toLowerCase()}? This action cannot be
						undone.
					</DialogDescription>
				</DialogHeader>
				<div
					className={`text-foreground grid grid-cols-[max-content_1fr] gap-2 text-sm`}
				>
					<span>Name:</span>
					<span className="font-semibold break-all">
						{entityName || "N/A"}
					</span>
					<span>ID:</span>
					<span className="font-semibold break-all">
						{entityId || "N/A"}
					</span>
				</div>
				<DialogFooter className="w-full justify-center sm:justify-center">
					<Button
						variant="outline"
						onClick={() => onOpenChange(false)}
						disabled={isLoading}
						data-testid={cancelButtonTestId}
					>
						Cancel
					</Button>
					<Button
						variant="destructive"
						onClick={onConfirm}
						disabled={isLoading}
						data-testid={confirmButtonTestId}
					>
						{isLoading ? <Spinner /> : "Delete"}
					</Button>
				</DialogFooter>
			</DialogContent>
		</Dialog>
	);
};
