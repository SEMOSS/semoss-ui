import { X } from "lucide-react";
import { Alert, AlertAction, AlertDescription } from "@semoss/ui/alert";
import { Button } from "@semoss/ui/button";

interface UndoBannerProps {
	onUndo: () => void;
	onDismiss: () => void;
}

/** A warning Alert above the canvas that offers to undo the assistant's last change. */
export function UndoBanner({ onUndo, onDismiss }: UndoBannerProps) {
	return (
		<Alert variant="warning">
			<AlertDescription>AI updated your automation.</AlertDescription>
			<AlertAction className="flex items-center gap-1">
				<Button
					type="button"
					variant="ghost"
					size="xs"
					onClick={onUndo}
				>
					Undo
				</Button>
				<Button
					type="button"
					variant="ghost"
					size="icon-xs"
					onClick={onDismiss}
					aria-label="Dismiss"
				>
					<X aria-hidden />
				</Button>
			</AlertAction>
		</Alert>
	);
}
