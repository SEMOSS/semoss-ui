import type { ReactNode } from "react";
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
	/** Whether the signed in user wrote it: it sits on the right, tinted. */
	isOwn?: boolean;
	/** A message that has not been sent: drawn dashed, and as wide as the room allows. */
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
 * A Teams conversation laid out the way Teams draws it: each message in a
 * bubble beside its author's picture, the user's own on the right. Hosts
 * give the content of each bubble, so a chat, a message about to be sent
 * and a thread read alike.
 */
export const TeamsConversation = ({
	messages,
	className,
}: TeamsConversationProps) => (
	<div className={cn("flex min-w-0 flex-col gap-3", className)}>
		{messages.map((message) => (
			<div
				key={message.id}
				data-message-id={message.id}
				className={cn(
					"flex min-w-0 items-start gap-2",
					message.isDraft ? "w-full" : "max-w-[85%]",
					message.isOwn && "flex-row-reverse self-end",
				)}
			>
				<ConnectorItemAvatar
					name={message.author}
					photoUrl={message.photoUrl}
				/>
				<div
					className={cn(
						"flex min-w-0 flex-col gap-1",
						message.isDraft && "flex-1",
						message.isOwn ? "items-end" : "items-start",
					)}
				>
					<span className="text-muted-foreground text-xs">
						{message.author}
						{message.time ? ` \u00b7 ${message.time}` : ""}
						{message.badge ? (
							<span className="text-primary ms-2 font-medium">
								{message.badge}
							</span>
						) : null}
					</span>
					<div
						className={cn(
							"min-w-0 rounded-lg px-3 py-1.5 text-sm",
							message.isDraft &&
								"w-full border-2 border-dashed border-[#5b5fc7]/60 bg-[#e8ebfa] text-[#242424] dark:bg-[#3b3d7a] dark:text-white",
							!message.isDraft &&
								(message.isOwn
									? "bg-[#e8ebfa]/60 dark:bg-[#3b3d7a]/60"
									: "border-border bg-background border"),
							message.badge && "ring-primary ring-2",
						)}
					>
						{message.children}
					</div>
				</div>
			</div>
		))}
	</div>
);
