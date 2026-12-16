import { useTranslation } from "@semoss/i18n";
import { getFileIconComponent } from "@semoss/shared";
import { Muted } from "@semoss/ui/typography";
import { cn } from "@semoss/ui/utils";
import { ConnectorAuthorAvatar } from "../../components/connector-author-avatar";
import { ConnectorItemRow } from "../../components/connector-item-row";
import { ConnectorTextBody } from "../../components/connector-text-body";
import { formatFullDate } from "../../core/connector.format";
import type {
	ConnectorSaveRequest,
	ConnectorSaver,
} from "../../core/use-connector-saver";
import type { TeamsAttachment, TeamsMessage } from "../microsoft.types";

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
	/** Whether a search found this message, which marks it. */
	isMatch?: boolean;
}

/**
 * One Teams message in a thread or chat: who wrote it and when, its text, and
 * the files attached to it.
 */
export const TeamsMessageItem = ({
	message,
	saver,
	serviceName,
	getAttachmentRequest,
	isMatch = false,
}: TeamsMessageItemProps) => {
	const { t, i18n } = useTranslation("connectors");
	const author = message.fromName ?? t("teams.someone");

	return (
		<article
			data-message-id={message.id}
			className={cn(
				"border-border flex min-w-0 flex-col gap-2 border-b py-3 last:border-b-0",
				isMatch && "bg-muted -mx-2 rounded-md border-b-0 px-2",
			)}
		>
			{isMatch ? (
				<span className="text-info text-xs font-medium">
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
			<TeamsMessageBody
				message={message}
				saver={saver}
				serviceName={serviceName}
				getAttachmentRequest={getAttachmentRequest}
			/>
		</article>
	);
};

/** Props for {@link TeamsMessageBody}. */
type TeamsMessageBodyProps = Pick<
	TeamsMessageItemProps,
	"message" | "saver" | "serviceName" | "getAttachmentRequest"
>;

/** What a Teams message says, and the files attached to it. */
export const TeamsMessageBody = ({
	message,
	saver,
	serviceName,
	getAttachmentRequest,
}: TeamsMessageBodyProps) => {
	const { t } = useTranslation("connectors");
	const files = message.attachments.filter((attachment) => attachment.isFile);
	return (
		<div className="flex min-w-0 flex-col gap-2">
			{message.isDeleted ? (
				<Muted>{t("teams.deleted")}</Muted>
			) : (
				<ConnectorTextBody
					text={message.body}
					isTruncated={message.isBodyTruncated}
					emptyText={t("teams.noText")}
				/>
			)}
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
						const itemKey =
							request?.key ?? `${message.id}:${index}`;
						const isBusy = request
							? saver.isBusy(request.key)
							: false;
						const FileIcon = getFileIconComponent(name);
						return (
							<ConnectorItemRow
								key={itemKey}
								itemKey={itemKey}
								icon={<FileIcon className="size-4" />}
								title={name}
								isBusy={isBusy}
								actions={
									request
										? {
												itemName: name,
												serviceName: serviceName,
												saveLabel: saver.saveLabel,
												savedLabel: saver.savedLabel(
													request.key,
												),
												isBusy: isBusy,
												onAddToContext:
													saver.addToContext
														? () =>
																saver.addToContext?.(
																	request,
																)
														: undefined,
												onSave: () =>
													saver.save(request),
											}
										: null
								}
							/>
						);
					})}
				</ul>
			) : null}
		</div>
	);
};
