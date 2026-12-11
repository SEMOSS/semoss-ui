import { Sparkles, X } from "lucide-react";
import { useTranslation } from "@semoss/i18n";
import { Alert, AlertAction, AlertTitle } from "@semoss/ui/alert";
import { Button } from "@semoss/ui/button";

interface UndoBannerProps {
	/** Puts back the steps the assistant replaced. */
	onUndo: () => void;
	/** Keeps the assistant's change and hides the banner. */
	onDismiss: () => void;
}

/**
 * The board's undo alert above the canvas: a card alert with the warning icon that offers to
 * undo the assistant's last change.
 */
export function UndoBanner({ onUndo, onDismiss }: UndoBannerProps) {
	const { t } = useTranslation("agent", { keyPrefix: "automation.canvas" });
	return (
		<Alert variant="warning">
			<Sparkles aria-hidden />
			<AlertTitle>{t("aiUpdated")}</AlertTitle>
			<AlertAction className="flex items-center gap-1">
				<Button
					type="button"
					variant="ghost"
					size="xs"
					onClick={onUndo}
				>
					{t("undo")}
				</Button>
				<Button
					type="button"
					variant="ghost"
					size="icon-xs"
					onClick={onDismiss}
					aria-label={t("dismiss")}
				>
					<X aria-hidden />
				</Button>
			</AlertAction>
		</Alert>
	);
}
