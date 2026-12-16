import {
	DownloadIcon,
	LoaderCircleIcon,
	MessageSquarePlusIcon,
} from "lucide-react";
import { useTranslation } from "@semoss/i18n";
import { ConnectorIconButton } from "./connector-icon-button";
import type { ConnectorItemActions } from "./connector-item-actions";
import { ConnectorSavedToggle } from "./connector-saved-toggle";

/** Props for {@link ConnectorItemQuickAction}. */
interface ConnectorItemQuickActionProps {
	/** The item's actions. */
	actions: ConnectorItemActions;
}

/**
 * The one action a row shows as a button, as the file explorer's rows do:
 * adding the item to the conversation, or saving it where the host takes
 * nothing into its context. Everything is on the row's right-click menu.
 * An item the host already holds shows that in place of the save button.
 * Renders nothing when the item can be neither.
 */
export const ConnectorItemQuickAction = ({
	actions,
}: ConnectorItemQuickActionProps) => {
	const { t } = useTranslation("connectors");
	const {
		itemName,
		onAddToContext,
		onSave,
		saveLabel,
		savedLabel,
		onUnsave,
		unsaveLabel,
		isBusy = false,
	} = actions;

	if (onAddToContext) {
		return (
			<ConnectorIconButton
				icon={isBusy ? LoaderCircleIcon : MessageSquarePlusIcon}
				label={t("actions.addToContext")}
				ariaLabel={t("actions.addNamedToContext", { name: itemName })}
				isInactive={isBusy}
				isSpinning={isBusy}
				onClick={onAddToContext}
			/>
		);
	}
	if (savedLabel) {
		return (
			<ConnectorSavedToggle
				savedLabel={savedLabel}
				itemName={itemName}
				onUnsave={onUnsave}
				unsaveLabel={unsaveLabel}
				isBusy={isBusy}
			/>
		);
	}
	if (onSave) {
		return (
			<ConnectorIconButton
				icon={isBusy ? LoaderCircleIcon : DownloadIcon}
				label={saveLabel}
				ariaLabel={t("actions.named", {
					action: saveLabel,
					name: itemName,
				})}
				isInactive={isBusy}
				isSpinning={isBusy}
				onClick={onSave}
			/>
		);
	}
	return null;
};
