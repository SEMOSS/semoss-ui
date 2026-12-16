import type { ReactNode } from "react";
import { useTranslation } from "@semoss/i18n";
import { getFileIconComponent } from "@semoss/shared";
import { cn, Muted } from "@semoss/ui/next";
import { ConnectorAuthorAvatar } from "../../components/connector-author-avatar";
import { ConnectorItemRow } from "../../components/connector-item-row";
import { ConnectorTextBody } from "../../components/connector-text-body";
import { formatFullDate } from "../../core/connector.format";
import type {
	ConnectorSaveRequest,
	ConnectorSaver,
} from "../../core/use-connector-saver";
import type {
	TeamsAttachment,
	TeamsImage,
	TeamsMessage,
} from "../microsoft.types";

/** Props for {@link TeamsMessageItem}. */
interface TeamsMessageItemProps {
	/** The message. */
	message: TeamsMessage;
	/** Saves the message's attachments into the insight. */
	saver: ConnectorSaver;
	/** The app's name, for the open action. */
	serviceName: string;
	/**
	 * How to save one of the message's attachments, or null when it cannot be
	 * saved.
	 */
	getAttachmentRequest: (
		attachment: TeamsAttachment,
	) => ConnectorSaveRequest | null;
	/**
	 * How to save one of the images pasted into the message. The index is its
	 * place among the message's images.
	 */
	getImageRequest: (image: TeamsImage, index: number) => ConnectorSaveRequest;
	/** Whether a search found this message, which marks it. */
	isMatch?: boolean;
}

/**
 * One Teams message in a thread or chat: who wrote it and when, its text, the
 * files attached to it, and the images pasted into it.
 */
export const TeamsMessageItem = ({
	message,
	saver,
	serviceName,
	getAttachmentRequest,
	getImageRequest,
	isMatch = false,
}: TeamsMessageItemProps) => {
	const { t, i18n } = useTranslation("connectors");
	const files = message.attachments.filter((attachment) => attachment.isFile);
	const images = message.images;
	const ImageIcon = getFileIconComponent("image.png");
	// a message of only images has no text to say so about
	const hasText = message.body.trim() !== "" || images.length === 0;

	const author = message.fromName ?? t("teams.someone");

	/** One row to save a file or an image of the message. */
	const renderRow = (
		itemKey: string,
		icon: ReactNode,
		name: string,
		request: ConnectorSaveRequest | null,
	) => {
		const isBusy = request ? saver.isBusy(request.key) : false;
		return (
			<ConnectorItemRow
				key={itemKey}
				itemKey={itemKey}
				icon={icon}
				title={name}
				isBusy={isBusy}
				actions={
					request
						? {
								itemName: name,
								serviceName: serviceName,
								saveLabel: saver.saveLabel,
								savedLabel: saver.savedLabel(request.key),
								isBusy: isBusy,
								onAddToContext: saver.addToContext
									? () => saver.addToContext?.(request)
									: undefined,
								onSave: () => saver.save(request),
							}
						: null
				}
			/>
		);
	};

	return (
		<article
			data-message-id={message.id}
			className={cn(
				"border-border flex min-w-0 flex-col gap-2 border-b py-3 last:border-b-0",
				isMatch && "bg-muted -mx-2 rounded-md border-b-0 px-2",
			)}
		>
			{isMatch ? (
				<span className="text-primary text-xs font-medium">
					{t("teams.searchMatch")}
				</span>
			) : null}
			<div className="flex min-w-0 items-center gap-2">
				<ConnectorAuthorAvatar name={author} />
				<span className="min-w-0 flex-1 truncate text-sm font-medium">
					{author}
				</span>
				<span className="text-muted-foreground max-w-1/2 shrink-0 text-end text-xs">
					{formatFullDate(message.createdDateTime, i18n.language)}
				</span>
			</div>
			{message.isDeleted ? (
				<Muted>{t("teams.deleted")}</Muted>
			) : hasText ? (
				<ConnectorTextBody
					text={message.body}
					isTruncated={message.isBodyTruncated}
					emptyText={t("teams.noText")}
				/>
			) : null}
			{files.length > 0 ? (
				<ul
					aria-label={t("teams.attachments")}
					className="flex flex-col"
				>
					{files.map((attachment, index) => {
						const name =
							attachment.name ??
							t("teams.attachment", { number: index + 1 });
						const request = getAttachmentRequest(attachment);
						const FileIcon = getFileIconComponent(name);
						return renderRow(
							request?.key ?? `${message.id}:${index}`,
							<FileIcon className="size-4" />,
							name,
							request,
						);
					})}
				</ul>
			) : null}
			{!message.isDeleted && images.length > 0 ? (
				<ul
					aria-label={t("teams.pastedImages", {
						count: images.length,
					})}
					className="flex flex-col"
				>
					{images.map((image, index) => {
						const name = t("teams.pastedImage", {
							number: index + 1,
						});
						const request = getImageRequest(image, index);
						return renderRow(
							// the row's key is in the page, so it is never the image's id
							`${message.id}:image:${index}`,
							<ImageIcon className="size-4" />,
							name,
							request,
						);
					})}
				</ul>
			) : null}
		</article>
	);
};
