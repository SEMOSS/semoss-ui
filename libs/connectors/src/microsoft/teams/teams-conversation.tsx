import type { ReactNode } from "react";
import { Badge } from "@semoss/ui/badge";
import { Bubble, BubbleContent } from "@semoss/ui/bubble";
import { Message, MessageContent, MessageHeader } from "@semoss/ui/message";
import { cn } from "@semoss/ui/utils";
import { ConnectorItemAvatar } from "../../components/connector-item-avatar";

/** One message of a {@link TeamsConversation}. */
export interface TeamsConversationMessage {
	id: string;
	/** Who wrote it, as the label reads. */
	author: string;
	/** Where the author's picture is, when the host has one. */
	photoUrl?: string;
	/** When it was written, as the label reads. */
	time?: string;
	/** Whether the signed in user wrote it: it sits on the right, in a tinted bubble. */
	isOwn?: boolean;
	/** A message that has not been sent: a dashed tinted bubble, as wide as the room allows. */
	isDraft?: boolean;
	/** Marks a message a search found. */
	badge?: string;
	/** What the message says and shows. */
	children: ReactNode;
}

/** Props for {@link TeamsConversation}. */
interface TeamsConversationProps {
	/** The messages, oldest first, so the newest is at the bottom. */
	messages: TeamsConversationMessage[];
	className?: string;
}

/**
 * A Teams conversation: each message beside its author's picture under a
 * sender line, the user's own in a tinted bubble on the right and everyone
 * else's unframed, as every chat in SEMOSS draws it. Hosts give the content
 * of each bubble, so a chat, a message about to be sent and a thread read
 * alike.
 */
export const TeamsConversation = ({
	messages,
	className,
}: TeamsConversationProps) => (
	<div className={cn("flex min-w-0 flex-col gap-3", className)}>
		{messages.map((message) => (
			<Message
				key={message.id}
				data-message-id={message.id}
				align={message.isOwn ? "end" : "start"}
				className="items-start"
			>
				<ConnectorItemAvatar
					name={message.author}
					photoUrl={message.photoUrl}
				/>
				<MessageContent className="gap-1">
					<MessageHeader className="px-0">
						<span className="min-w-0 truncate">
							{message.author}
							{message.time ? ` \u00b7 ${message.time}` : ""}
						</span>
						{message.badge ? (
							<Badge variant="secondary">{message.badge}</Badge>
						) : null}
					</MessageHeader>
					<Bubble
						// a search match is outlined, so it stands out from the unframed replies
						variant={
							message.isOwn || message.isDraft
								? "tinted"
								: message.badge
									? "outline"
									: "ghost"
						}
						align={message.isOwn ? "end" : "start"}
						className={cn(message.isDraft && "w-full max-w-full")}
					>
						<BubbleContent
							className={cn(
								message.isDraft &&
									"border-primary/60 w-full border-2 border-dashed",
								message.badge && "ring-ring ring-2",
							)}
						>
							{message.children}
						</BubbleContent>
					</Bubble>
				</MessageContent>
			</Message>
		))}
	</div>
);
