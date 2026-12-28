import { Bubble, BubbleContent } from "@semoss/ui/bubble";
import { Message, MessageContent } from "@semoss/ui/message";
import { Muted } from "@semoss/ui/typography";
import { cn } from "@semoss/ui/utils";
import type { ConversationMessage } from "../types/message";
import {
	messagePartBlocks,
	type OwnedMessagePart,
	ownedMessageParts,
} from "../utils/message-presentation";
import { MessagePart } from "./message-part";
import { MessageTimestamp } from "./message-timestamp";

/**
 * The person's own message: a tinted bubble on the end side, built from the same `Message` and
 * `Bubble` primitives as the playground. The bubble's `max-w-4/5` resolves against a full-width
 * `MessageContent`, never against the bubble's own content, so short text such as "nj" cannot
 * collapse to a one-letter column. Kept apart from `MessageTimelineEntry`, whose `w-fit` shell
 * is sized for the agent's side.
 */
export function MessageUserEntry({
	message,
	parts = ownedMessageParts(message),
	createdAt = message.createdAt,
	layout = "chat",
	agentName,
}: {
	message: ConversationMessage;
	/** Presentation parts of this message, in order. */
	parts?: OwnedMessagePart[];
	createdAt?: string;
	/** Carried as `data-layout` so part text can size itself for the Work bubbles. */
	layout?: "chat" | "bubbles";
	/** Names the agent in the "sent while working" caption. */
	agentName: string;
}) {
	return (
		<Message
			align="end"
			data-layout={layout}
			aria-label="Your message"
			className="mt-6 flex-col items-end first:mt-0"
		>
			<MessageContent className="items-end">
				<Bubble align="end" variant="tinted">
					<BubbleContent className="flex flex-col gap-2">
						{messagePartBlocks(parts).map((block) =>
							block.type === "tools" ? null : (
								<div
									key={block.key}
									data-scroll-anchor={block.key}
									className={cn(
										"max-w-full min-w-0",
										block.item.part.type === "media" &&
											"bg-background text-foreground rounded-xl p-1",
									)}
								>
									<MessagePart
										part={block.item.part}
										role={block.item.message.role}
										phase={block.item.message.live?.phase}
										createdAt={block.item.message.createdAt}
										agentName="You"
									/>
								</div>
							),
						)}
					</BubbleContent>
				</Bubble>
				{message.sentWhileWorking && (
					<Muted>Sent while {agentName} was working</Muted>
				)}
			</MessageContent>
			<MessageTimestamp createdAt={createdAt} />
		</Message>
	);
}
