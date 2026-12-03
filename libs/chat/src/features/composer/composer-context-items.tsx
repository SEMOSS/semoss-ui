import { FileIcon } from "lucide-react";
import { useTranslation } from "@semoss/i18n";
import { ConnectorBrandIcon } from "@semoss/shared";
import { findConnectorSource } from "../connectors/viewers/connector-sources";
import type { ContextItemsStore } from "../room/room-context-items.store";
import { FilePreviewTile } from "./composer-file-preview-tile";
import { useComposerContextItems } from "./use-composer-context-items";

/** Props for {@link ContextItems}. */
interface ContextItemsProps {
	/** The room's queue for its next message. */
	contextItems: ContextItemsStore;
}

/**
 * The files added to context, shown with the input's attachments until the
 * next message takes them: a named chip for each, marked with the app it came
 * from. Each can be taken off; it stays in the chat's files. Renders nothing when none are waiting.
 */
export const ContextItems = ({ contextItems }: ContextItemsProps) => {
	const { t } = useTranslation("room");
	const items = useComposerContextItems(contextItems, (state) => state.items);

	return items.map((item) => {
		const brand = item.service
			? findConnectorSource(item.service)?.brand
			: undefined;
		return (
			<FilePreviewTile
				key={item.id}
				name={item.name}
				detail={t("contextItems.label")}
				badge={
					brand ? (
						<ConnectorBrandIcon brand={brand} className="size-3" />
					) : (
						<FileIcon aria-hidden className="size-3" />
					)
				}
				removeLabel={t("contextItems.remove", { name: item.name })}
				onRemove={() => contextItems.remove(item.id)}
			/>
		);
	});
};
