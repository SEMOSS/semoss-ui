import { memo } from "react";
import { P } from "@semoss/ui/typography";
import { cn } from "@semoss/ui/utils";
import { AgentRunCard } from "@/features/runs/components/agent-run-card";
import { ToolCallCard } from "@/features/tools/components/tool-call-card";
import type {
	ConversationMessage,
	ConversationMessagePart,
	PlaygroundTurnPhase,
} from "../types/message";
import { MessageMarkdown } from "./message-markdown";
import { MessageMediaPart } from "./message-media-part";
import { MessageRichText } from "./message-rich-text";
import { MessageThinkingPart } from "./message-thinking-part";

/** Render one part with its source message's streaming lifecycle. */
export const MessagePart = memo(function MessagePart({
	part,
	role,
	phase,
	createdAt,
	agentName,
	stage,
	keepOpen,
}: {
	part: ConversationMessagePart;
	role: ConversationMessage["role"];
	phase?: PlaygroundTurnPhase;
	createdAt?: string;
	agentName: string;
	/** Stage name for a thinking part with no heading of its own. */
	stage?: string;
	/** Hold a thinking part open while it is the newest of a working turn. */
	keepOpen?: boolean;
}) {
	const shouldFlush =
		phase === "cancelled" ||
		phase === "cancelling" ||
		phase === "failed" ||
		phase === "awaiting_approval";
	const isLive = !!phase && phase !== "completed" && !shouldFlush;
	switch (part.type) {
		case "text":
			return (
				<div
					className={cn("min-w-0", role === "user" && "max-w-prose")}
				>
					{role === "user" && part.contentFormat === "html-v1" ? (
						<MessageRichText html={part.text} />
					) : role === "user" ? (
						<P
							dir="auto"
							className="text-sm leading-6 wrap-anywhere whitespace-pre-wrap group-data-[layout=bubbles]/message:text-base"
						>
							{part.text}
						</P>
					) : (
						<MessageMarkdown
							text={part.text}
							shouldFlush={shouldFlush}
							isStreaming={isLive && part.state === "active"}
						/>
					)}
				</div>
			);
		case "thinking":
			return (
				<MessageThinkingPart
					text={part.text}
					shouldFlush={shouldFlush}
					isStreaming={isLive && part.state === "active"}
					stage={stage}
					keepOpen={keepOpen}
				/>
			);
		case "tool":
			return <ToolCallCard tool={part.tool} createdAt={createdAt} />;
		case "run":
			return (
				<AgentRunCard
					compact
					run={{
						...part.run,
						workspaceName:
							part.run.workspaceName ||
							(!part.run.parentRunId ? agentName : undefined),
					}}
				/>
			);
		case "media":
			return (
				<MessageMediaPart
					fileName={part.fileName}
					fileLocation={part.fileLocation}
					mimeType={part.mimeType}
					image={part.image}
				/>
			);
	}
});
