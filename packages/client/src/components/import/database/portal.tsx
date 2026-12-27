import { X } from "lucide-react";
import type React from "react";
import { useEffect } from "react";
import ReactDOM from "react-dom";
import { Button } from "@semoss/ui/button";

interface PortalModalProps {
	open: boolean;
	onClose: () => void;
	contentId: string;
}

export const PortalModal: React.FC<PortalModalProps> = ({
	open,
	onClose,
	contentId,
}) => {
	useEffect(() => {
		if (!open) return;
		const onKeyDown = (e: KeyboardEvent) => {
			if (e.key === "Escape") onClose();
		};
		window.addEventListener("keydown", onKeyDown);
		return () => window.removeEventListener("keydown", onKeyDown);
	}, [open, onClose]);

	const root = document.getElementById("root");
	if (!open || !root) return null;

	return ReactDOM.createPortal(
		<div className="pointer-events-auto fixed inset-0 z-50 flex min-h-screen min-w-full flex-col items-center justify-start overflow-hidden">
			<div className="border-border bg-card pointer-events-auto relative z-50 flex min-w-full flex-col overflow-hidden border p-6 shadow-lg">
				<Button
					variant="ghost"
					size="icon"
					aria-label="Close"
					onClick={onClose}
					className="text-foreground hover:bg-accent hover:text-accent-foreground pointer-events-auto absolute top-4 right-4 z-50"
				>
					<X className="size-5" />
				</Button>
				<div id={contentId} />
			</div>
		</div>,
		root,
	);
};
