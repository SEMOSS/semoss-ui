import {
	Button,
	Dialog,
	DialogContent,
	DialogDescription,
	DialogFooter,
	DialogHeader,
	DialogTitle,
} from "@semoss/ui/next";

interface StopRecordingDialogProps {
	open: boolean;
	onClose: () => void;
	onDiscard: () => void;
	onSave: () => void;
}

export function StopRecordingDialog({
	open,
	onClose,
	onDiscard,
	onSave,
}: StopRecordingDialogProps) {
	return (
		<Dialog open={open} onOpenChange={(next) => !next && onClose()}>
			<DialogContent className="sm:max-w-md">
				<DialogHeader>
					<DialogTitle>Stop recording?</DialogTitle>
					<DialogDescription>
						Save your steps for replay or discard this recording.
					</DialogDescription>
				</DialogHeader>
				<DialogFooter>
					<Button variant="ghost" onClick={onClose}>
						Keep recording
					</Button>
					<Button variant="destructive" onClick={onDiscard}>
						Discard
					</Button>
					<Button onClick={onSave}>Save steps</Button>
				</DialogFooter>
			</DialogContent>
		</Dialog>
	);
}
