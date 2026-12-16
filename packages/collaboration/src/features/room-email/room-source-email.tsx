import { ExternalLink, Forward, Reply } from "lucide-react";
import { Button, buttonVariants } from "@semoss/ui/button";
import { Tooltip, TooltipContent, TooltipTrigger } from "@semoss/ui/tooltip";
import { P } from "@semoss/ui/typography";
import { cn } from "@semoss/ui/utils";
import { PersonAvatar } from "@/features/collaboration/components/person-avatar";
import type { WorkspaceMessage } from "@/features/collaboration/state/collaboration.types";
import { safeSourceUrl } from "@/features/connectors/api/microsoft";
import { EmailAttachmentReferences } from "@/features/email/email-attachment-references";
import { hasDisplayContent } from "@/features/email/email-html";
import { EmailMessageHeader } from "@/features/email/email-message-header";
import { SourceMessageBody } from "@/features/email/source-message-body";
import type { RoomSource } from "@/features/rooms/source-import/room-source";
import { RoomSourceAttachments } from "./room-source-attachments";

/** What the reader shows of a source; a thread the room only reads lists no envelopes. */
export type EmailReaderSource = Pick<
	RoomSource,
	| "threadId"
	| "title"
	| "channel"
	| "kind"
	| "nativeId"
	| "webLink"
	| "messages"
>;

interface RoomSourceEmailProps {
	/** The room's imported envelope metadata and permitted source identities. */
	source: EmailReaderSource;
	/** A currently permitted source message, loaded through its source API. */
	message: WorkspaceMessage;
	isLoading: boolean;
	/** Absent where the owner only reads the email. */
	onReply?: (messageId: string) => void;
	onForward?: (messageId: string) => void;
}

/** The existing Work source-email reader, with its data and actions owned by a room. */
export function RoomSourceEmail({
	source,
	message,
	isLoading,
	onReply,
	onForward,
}: RoomSourceEmailProps) {
	const metadata = source.messages.find((item) => item.id === message.id);
	const name = message.fromName || metadata?.fromName;
	const address = message.fromAddress || metadata?.fromAddress;
	const subject =
		message.subject || metadata?.subject || source.title || "Email";
	const webLink = safeSourceUrl(
		message.webLink ||
			(message.id === source.nativeId ? source.webLink : undefined),
	);
	const hasBody =
		message.displayBody &&
		(message.displayBody.contentType === "html"
			? hasDisplayContent(message.displayBody.content, "email")
			: Boolean(message.displayBody.content.trim()));
	const fileAttachments = message.attachments ?? [];
	// display-only names when the provider listed no native attachments
	const attachmentNames = fileAttachments.length
		? []
		: (message.displayBody?.attachments ?? []);
	const canAnswer =
		Boolean(onReply || onForward) &&
		source.channel === "email" &&
		source.kind !== "sample" &&
		Boolean(metadata) &&
		!message.excluded;
	return (
		<section
			aria-label="Email reader"
			className="bg-background min-w-0 space-y-2"
		>
			<EmailMessageHeader
				subject={subject}
				name={name}
				avatar={
					<PersonAvatar
						name={name || address || "Participant"}
						email={address}
					/>
				}
				address={address}
				at={message.at || metadata?.at}
				to={message.to ?? metadata?.to}
				cc={message.cc ?? metadata?.cc}
				actions={
					<>
						{canAnswer && onReply && (
							<Tooltip>
								<TooltipTrigger
									render={
										<Button
											type="button"
											variant="ghost"
											size="icon-sm"
											className="pointer-coarse:size-11"
											aria-label="Reply"
											disabled={isLoading}
											onClick={() =>
												onReply?.(message.id)
											}
										/>
									}
								>
									<Reply aria-hidden="true" />
								</TooltipTrigger>
								<TooltipContent>Reply</TooltipContent>
							</Tooltip>
						)}
						{canAnswer && onForward && (
							<Tooltip>
								<TooltipTrigger
									render={
										<Button
											type="button"
											variant="ghost"
											size="icon-sm"
											className="pointer-coarse:size-11"
											aria-label="Forward"
											disabled={isLoading}
											onClick={() =>
												onForward(message.id)
											}
										/>
									}
								>
									<Forward aria-hidden="true" />
								</TooltipTrigger>
								<TooltipContent>Forward</TooltipContent>
							</Tooltip>
						)}
						{webLink && (
							<Tooltip>
								<TooltipTrigger
									render={
										<a
											aria-label="Open in Outlook"
											href={webLink}
											target="_blank"
											rel="noopener noreferrer"
											className={cn(
												buttonVariants({
													variant: "ghost",
													size: "icon-sm",
												}),
												"pointer-coarse:size-11",
											)}
										/>
									}
								>
									<ExternalLink aria-hidden="true" />
								</TooltipTrigger>
								<TooltipContent>Open in Outlook</TooltipContent>
							</Tooltip>
						)}
					</>
				}
			/>
			<div className="space-y-2 pt-2">
				{message.displayBody ? (
					<SourceMessageBody
						key={message.id}
						body={
							hasBody
								? message.displayBody
								: {
										...message.displayBody,
										contentType: "text",
										content:
											message.text ||
											"No message text is available.",
									}
						}
						channel="email"
						title={`Email from ${name || address || "Participant"}`}
						presentation="reader"
						showAttachments={false}
					/>
				) : (
					<P className="max-w-prose leading-relaxed break-words whitespace-pre-wrap">
						{message.text || "No message text is available."}
					</P>
				)}
				<RoomSourceAttachments
					source={source}
					message={message}
					attachments={fileAttachments}
				/>
				<EmailAttachmentReferences attachments={attachmentNames} />
				{message.isTruncated && !message.displayBody?.isTruncated && (
					<P className="text-warning">
						Source text was truncated. Open the original email in
						Outlook to read everything.
					</P>
				)}
			</div>
		</section>
	);
}
