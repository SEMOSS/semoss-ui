import type { ReactNode } from "react";
import { Translation } from "@semoss/i18n";
import { Bubble, BubbleContent } from "@semoss/ui/bubble";
import { Muted } from "@semoss/ui/typography";
import { cn } from "@semoss/ui/utils";
import { AgentAvatar } from "@/components/common/agent-avatar";
import type { AgentConfiguration } from "@/features/agents/types/agent";
import { DelegationReplyCard } from "@/features/delegations/components/delegation-reply-card";
import { DelegationRequestCard } from "@/features/delegations/components/delegation-request-card";
import type { ConversationMessage } from "../types/message";
import {
	liveThinkingKey,
	messagePartBlocks,
	type OwnedMessagePart,
	ownedMessageParts,
	withoutRecoveredFailures,
} from "../utils/message-presentation";
import { thinkingStage } from "../utils/thinking-stage";
import { MessageActions } from "./message-actions";
import { MessagePart } from "./message-part";
import { MessageTaskOutcome } from "./message-task-outcome";
import { MessageTimestamp } from "./message-timestamp";
import { MessageToolActivity } from "./message-tool-activity";
import { MessageUserEntry } from "./message-user-entry";

/** The tinted bubble around the person's own message; any other message is left as it is. */
function Bubbled({
	isTinted,
	children,
}: {
	isTinted: boolean;
	children: ReactNode;
}) {
	if (!isTinted) return children;
	return (
		// The article is `w-fit`, so its width comes from this bubble. The default `max-w-4/5`
		// would cap the bubble at 80% of that content-derived width and wrap short text per letter.
		<Bubble variant="tinted" align="end" className="max-w-full">
			<BubbleContent>{children}</BubbleContent>
		</Bubble>
	);
}

/** One response shell, with original ownership retained for every part. */
export function MessageTimelineEntry({
	message,
	agent,
	agentImage,
	parts = ownedMessageParts(message),
	createdAt = message.createdAt,
	layout = "chat",
	leadingVisual,
}: {
	message: ConversationMessage;
	agent: AgentConfiguration;
	/** The agent's picture for its own messages; left out, they keep its initials. */
	agentImage?: string;
	/** Presentation parts may span several consecutive assistant messages. */
	parts?: OwnedMessagePart[];
	createdAt?: string;
	/** Work can distinguish assistant turns from source cards with opposing bubbles. */
	layout?: "chat" | "flat" | "bubbles";
	/** Optional decorative Work identity; direct chat keeps its own avatar. */
	leadingVisual?: ReactNode;
}) {
	const isUser = message.role === "user";
	const liveThinking = liveThinkingKey(parts);
	const isFlat = layout === "flat";
	const isBubble = layout === "bubbles";
	const isWork = isFlat || isBubble;
	// the person's own words sit in a tinted bubble, its tail toward them
	const isTinted = isUser && !isFlat;
	const reply = message.delegationReply;
	const request = message.delegationRequest;
	const isDelegation = !!(reply || request);
	const caption = message.sentWhileWorking && (
		<Muted className={cn("text-xs", !isFlat && "self-end")}>
			<Translation ns="transcript">
				{(t) => t("queue.readCaption", { agent: agent.name })}
			</Translation>
		</Muted>
	);
	// the person's own words get their own playground-style message, not this agent-side shell
	if (isUser && !isFlat && !isDelegation)
		return (
			<MessageUserEntry
				message={message}
				caption={caption}
				parts={parts}
				createdAt={createdAt}
				layout={isBubble ? "bubbles" : "chat"}
			/>
		);
	// only the agent's side: the person's own messages never show a picture
	const portrait = { name: agent.name, avatar: agentImage };
	const outcomes = new Map<string, ConversationMessage["taskOutcome"]>();
	for (const source of [message, ...parts.map((item) => item.message)]) {
		if (source.role === "assistant" && source.taskOutcome)
			outcomes.set(source.runId ?? source.id, source.taskOutcome);
	}

	return (
		<article
			data-layout={layout}
			className={cn(
				"group/message relative flex min-w-0 gap-3",
				!isWork && "mt-6 flex-col first:mt-0",
				!isWork && isUser
					? "ms-auto w-fit max-w-full items-end"
					: !isBubble && "w-full",
				isBubble &&
					"w-fit max-w-full flex-col @md/conversation:max-w-prose",
				isBubble && (isUser ? "ms-auto ps-4" : "me-auto pe-4"),
			)}
			aria-label={
				isUser
					? "Your message"
					: `Message from ${reply?.assignee ?? request?.requester ?? agent.name}`
			}
		>
			{isFlat &&
				!isDelegation &&
				(leadingVisual ?? (
					<AgentAvatar
						agent={isUser ? { name: "You" } : portrait}
						size="sm"
					/>
				))}
			<div
				className={cn(
					"flex max-w-full min-w-0 flex-1 flex-col gap-2",
					!isWork && isUser && "w-full max-w-prose",
				)}
			>
				{!isDelegation && (!isUser || isFlat) && (
					<div className="flex min-h-6 min-w-0 flex-wrap items-center gap-x-2 gap-y-1">
						{isBubble
							? (leadingVisual ?? (
									<AgentAvatar agent={portrait} size="xs" />
								))
							: !isFlat && (
									<AgentAvatar agent={portrait} size="xs" />
								)}
						<Muted className="text-foreground text-sm font-medium wrap-anywhere">
							{isUser ? "You" : agent.name}
						</Muted>
						{!isBubble && (
							<MessageTimestamp
								createdAt={createdAt}
								className={isWork ? "opacity-100" : undefined}
							/>
						)}
					</div>
				)}
				<Bubbled isTinted={isTinted}>
					<div
						className={cn(
							"flex max-w-full min-w-0 flex-col gap-2",
							isTinted && "w-full",
							isBubble &&
								!isUser &&
								"border-border bg-card text-card-foreground overflow-hidden rounded-2xl rounded-bl-md border px-4 py-3",
						)}
					>
						{isDelegation && (
							<div className="min-w-0">
								{reply && <DelegationReplyCard reply={reply} />}
								{request && (
									<DelegationRequestCard request={request} />
								)}
							</div>
						)}
						{!isDelegation &&
							messagePartBlocks(
								withoutRecoveredFailures(parts),
							).map((block) =>
								block.type === "tools" ? (
									<MessageToolActivity
										key={block.key}
										items={block.items}
										agentName={agent.name}
										liveThinking={liveThinking}
									/>
								) : liveThinking &&
									block.item.part.type === "thinking" &&
									block.item.key !== liveThinking ? null : (
									<div
										key={block.key}
										data-scroll-anchor={block.key}
										className={cn(
											"max-w-full min-w-0",
											isBubble &&
												isUser &&
												block.item.part.type ===
													"media" &&
												"bg-background text-foreground rounded-xl p-1",
										)}
									>
										<MessagePart
											part={block.item.part}
											role={block.item.message.role}
											phase={
												block.item.message.live?.phase
											}
											createdAt={
												block.item.message.createdAt
											}
											agentName={agent.name}
											keepOpen={
												block.item.key === liveThinking
											}
											stage={
												block.item.part.type ===
												"thinking"
													? thinkingStage(
															parts.map(
																({ part }) =>
																	part,
															),
															parts.indexOf(
																block.item,
															),
														)
													: undefined
											}
										/>
									</div>
								),
							)}
					</div>
				</Bubbled>
				{caption}
				{!isUser &&
					[...outcomes].map(([id, outcome]) => (
						<MessageTaskOutcome key={id} outcome={outcome} />
					))}
				<MessageActions message={message} parts={parts} />
				{!isBubble && ((!isWork && isUser) || isDelegation) && (
					<MessageTimestamp
						createdAt={createdAt}
						className="absolute end-2 top-full pt-1"
					/>
				)}
			</div>
		</article>
	);
}
