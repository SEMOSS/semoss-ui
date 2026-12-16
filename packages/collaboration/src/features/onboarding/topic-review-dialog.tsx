import type { ReactNode } from "react";
import {
	Dialog,
	DialogContent,
	DialogDescription,
	DialogHeader,
	DialogTitle,
} from "@semoss/ui/dialog";

interface TopicReviewDialogProps {
	title: string;
	description: string;
	isBusy: boolean;
	triggerId: string;
	onClose: () => void;
	children: ReactNode;
}

/** Shared review composition with explicit pending dismissal, focus return and reduced-motion overlays. */
export function TopicReviewDialog({
	title,
	description,
	isBusy,
	triggerId,
	onClose,
	children,
}: TopicReviewDialogProps) {
	return (
		<Dialog
			open
			onOpenChange={(isOpen) => {
				if (!isOpen && !isBusy) onClose();
			}}
		>
			<DialogContent
				showCloseButton={!isBusy}
				className="min-w-0 sm:max-w-4xl"
				finalFocus={() => document.getElementById(triggerId)}
			>
				<DialogHeader>
					<DialogTitle>{title}</DialogTitle>
					<DialogDescription>{description}</DialogDescription>
				</DialogHeader>
				{children}
			</DialogContent>
		</Dialog>
	);
}
