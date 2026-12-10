import { observer } from "mobx-react-lite";
import { Renderer, type SerializedState } from "@semoss/renderer";
import { Button } from "@semoss/ui/button";
import { DialogFooter, DialogHeader, DialogTitle } from "@semoss/ui/dialog";

interface PreviewDialogProps {
	/** State to load in the preview */
	state: SerializedState;

	/** Method called to close dialog */
	onClose: () => void;
}

export const PreviewDialog = observer((props: PreviewDialogProps) => {
	const { state, onClose = () => null } = props;

	return (
		<div className="flex w-full max-w-full min-w-0 flex-col gap-3 overflow-hidden p-6">
			<DialogHeader>
				<DialogTitle className="text-base leading-6 font-medium">
					Preview
				</DialogTitle>
			</DialogHeader>
			<div className="border-border bg-background relative h-[70vh] w-full max-w-full min-w-0 overflow-auto rounded-md border">
				<Renderer state={state} />
			</div>
			<DialogFooter>
				<Button variant="outline" onClick={onClose}>
					Cancel
				</Button>
			</DialogFooter>
		</div>
	);
});
