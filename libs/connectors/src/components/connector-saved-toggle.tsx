import { LoaderCircleIcon, XIcon } from "lucide-react";
import { useTranslation } from "@semoss/i18n";
import { Button, cn } from "@semoss/ui/next";
import { ConnectorSavedMark } from "./connector-saved-mark";

/**
 * The mark of a held item for a button that is not ours to style, such as a
 * file explorer row's action: a check that turns into a cross while the button
 * around it is hovered or focused.
 */
export const ConnectorSavedRemoveIcon = () => (
	<span className="flex items-center justify-center">
		<span className="[button:focus-visible_&]:hidden [button:hover_&]:hidden">
			<ConnectorSavedMark />
		</span>
		<XIcon
			aria-hidden
			className="hidden [button:focus-visible_&]:block [button:hover_&]:block"
		/>
	</span>
);

/** Props for {@link ConnectorSavedToggle}. */
interface ConnectorSavedToggleProps {
	/** What the host says of an item it holds, such as `In This Persona`. */
	savedLabel: string;
	/** The item's name, for the accessible names. */
	itemName: string;
	/** Takes the item out of the host. Without it the mark only says the item is held. */
	onUnsave?: () => void;
	/** Names that action, such as `Remove from Persona`. */
	unsaveLabel?: string;
	/** Whether the item is being taken out. */
	isBusy?: boolean;
}

/**
 * The mark of an item the host holds, as wide as the save button it stands in
 * for. Where the host can take the item out again, the mark turns into a
 * remove button when the pointer is over the row or the button has focus. The
 * button does not take a tap on a touch screen, where there is no pointer to
 * show it first; the item's long-press menu offers the action there.
 */
export const ConnectorSavedToggle = ({
	savedLabel,
	itemName,
	onUnsave,
	unsaveLabel,
	isBusy = false,
}: ConnectorSavedToggleProps) => {
	const { t } = useTranslation("connectors");
	const box =
		"flex size-8 shrink-0 items-center justify-center [@media(pointer:coarse)]:size-9";
	const mark = (
		<span
			role="img"
			aria-label={t("actions.named", {
				action: savedLabel,
				name: itemName,
			})}
			title={savedLabel}
			className={box}
		>
			<ConnectorSavedMark />
		</span>
	);
	if (!onUnsave || !unsaveLabel) {
		return mark;
	}
	if (isBusy) {
		return (
			<span className={box} aria-busy>
				<LoaderCircleIcon
					aria-hidden
					className="text-muted-foreground size-4 motion-safe:animate-spin"
				/>
			</span>
		);
	}
	return (
		<span className="group/saved relative flex shrink-0">
			<span className="group-focus-within/saved:invisible group-hover/saved:invisible">
				{mark}
			</span>
			<Button
				variant="ghost"
				size="icon-sm"
				aria-label={t("actions.named", {
					action: unsaveLabel,
					name: itemName,
				})}
				title={unsaveLabel}
				className={cn(
					"absolute inset-0 size-8 rounded-sm opacity-0 group-hover/saved:opacity-100 focus-visible:opacity-100 [@media(hover:none)]:pointer-events-none [@media(pointer:coarse)]:size-9",
				)}
				onClick={onUnsave}
			>
				<XIcon aria-hidden />
			</Button>
		</span>
	);
};
