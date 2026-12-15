import type { ReactNode } from "react";
import { Alert, AlertDescription, AlertTitle, Button } from "@semoss/ui/next";

export interface ConfirmAlertProps {
	title: string;
	children: ReactNode;
	confirmLabel: string;
	onConfirm: () => void;
	onCancel: () => void;
}

/**
 * Asks "are you sure?" on the page itself. Used instead of a browser popup,
 * which looks different from the rest of the editor and can be blocked when
 * the app is shown inside an iframe.
 */
export function ConfirmAlert({
	title,
	children,
	confirmLabel,
	onConfirm,
	onCancel,
}: ConfirmAlertProps) {
	return (
		<Alert>
			<AlertTitle>{title}</AlertTitle>
			<AlertDescription>
				<p>{children}</p>
				<div className="mt-2 flex gap-2">
					<Button type="button" size="sm" onClick={onConfirm}>
						{confirmLabel}
					</Button>
					<Button
						type="button"
						size="sm"
						variant="outline"
						onClick={onCancel}
					>
						Cancel
					</Button>
				</div>
			</AlertDescription>
		</Alert>
	);
}
