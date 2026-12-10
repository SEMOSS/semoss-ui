import { useState } from "react";
import { useSessionInsight } from "@semoss/sdk/react";
import { Button } from "@semoss/ui/button";
import {
	Dialog,
	DialogContent,
	DialogDescription,
	DialogFooter,
	DialogHeader,
	DialogTitle,
} from "@semoss/ui/dialog";
import { toast } from "@semoss/ui/toast";

interface PromptDeleteModalProps {
	/** Whether the modal is open */
	isOpen: boolean;

	/** Close the modal; called after a delete, whether or not it worked */
	onClose(): void;

	/** ID of the prompt to delete */
	promptId: string;

	/** Called once the prompt is deleted */
	onDelete?: () => void;
}

/**
 * Confirms, then deletes a prompt.
 */
export const PromptDeleteModal = (props: PromptDeleteModalProps) => {
	const { isOpen, onClose, promptId, onDelete } = props;

	const { run: runPixel } = useSessionInsight();

	const [loading, setLoading] = useState(false);

	const deletePrompt = async () => {
		try {
			setLoading(true);

			const response = await runPixel(
				`DeletePrompt(promptId='${promptId}');`,
			);

			const operationType = response.pixelReturn[0].operationType;
			const output = response.pixelReturn[0].output;

			if (operationType.indexOf("ERROR") === -1) {
				toast.add({ type: "success", title: "Successfully deleted" });
				onDelete?.();
			} else {
				toast.add({ type: "error", title: String(output) });
			}
		} catch (e) {
			toast.add({ type: "error", title: String(e) });
		} finally {
			setLoading(false);
			onClose();
		}
	};

	return (
		<Dialog
			open={isOpen}
			onOpenChange={(open) => {
				if (!open) onClose();
			}}
		>
			<DialogContent className="sm:max-w-[425px]" showCloseButton={false}>
				<DialogHeader>
					<DialogTitle className="text-base leading-6 font-medium">
						Are you sure?
					</DialogTitle>
					<DialogDescription>
						This action is irreversible. This will permanently
						delete this prompt.
					</DialogDescription>
				</DialogHeader>
				<DialogFooter>
					<Button
						variant="outline"
						disabled={loading}
						onClick={() => onClose()}
					>
						Cancel
					</Button>
					<Button
						variant="destructive"
						disabled={loading}
						onClick={() => deletePrompt()}
					>
						Delete
					</Button>
				</DialogFooter>
			</DialogContent>
		</Dialog>
	);
};
