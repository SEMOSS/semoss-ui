import { CopyIcon, PaperclipIcon, RefreshCwIcon } from "lucide-react";
import {
	ChatGeneratingIndicator,
	ChatReasoning,
	ChatToolCallRow,
} from "@semoss/shared";
import { Badge } from "@semoss/ui/badge";
import { Bubble, BubbleContent } from "@semoss/ui/bubble";
import { Markdown } from "@semoss/ui/markdown";
import { Message, MessageContent, MessageFooter } from "@semoss/ui/message";
import { Muted } from "@semoss/ui/typography";
import { FeedbackButtons } from "@/components/engine/FeedbackButtons";
import type { ModelChatMessage as ModelChatMessageModel } from "@/stores/workbench/model";
import { ModelChatActionButton } from "./model-chat-action-button";

/**
 * A message's actions show while it is hovered or holds focus, and stay
 * visible on touch screens, which cannot hover. They keep their space while
 * hidden, so showing them never moves the transcript.
 */
const MESSAGE_ACTIONS_CLASS =
	"flex flex-row flex-wrap items-center gap-0.5 transition-opacity [@media(hover:hover)_and_(pointer:fine)]:pointer-events-none [@media(hover:hover)_and_(pointer:fine)]:opacity-0 focus-within:pointer-events-auto focus-within:opacity-100 group-hover/message:pointer-events-auto group-hover/message:opacity-100";

interface ModelChatMessageProps {
	/** The turn to render. */
	message: ModelChatMessageModel;
	/** Rating already recorded for this message, when the user submitted one. */
	feedback: "true" | "false" | null;
	/** Record a thumbs up/down for an assistant message. */
	onFeedback: (messageId: string, rating: "true" | "false") => void;
	/** Re-send the prompt that produced this assistant message. */
	onRewrite: (messageId: string) => void;
	/** Whether actions that start a new turn should be disabled. */
	isBusy: boolean;
}

/**
 * One turn in the model chat transcript. User prompts sit in a right-aligned
 * bubble; the model's reply is rendered bare so long answers read as page
 * content rather than as chat.
 *
 * @name ModelChatMessage
 * @return The rendered turn.
 */
export const ModelChatMessage = ({
	message,
	feedback,
	onFeedback,
	onRewrite,
	isBusy,
}: ModelChatMessageProps) => {
	const copy = () => {
		void navigator.clipboard.writeText(message.text);
	};

	if (message.io === "INPUT") {
		return (
			<Message
				align="end"
				className="ms-auto"
				data-testid={`model-chat-message-input-${message.id}`}
			>
				<MessageContent className="items-end">
					<Bubble variant="tinted" align="end">
						<BubbleContent>
							<span
								dir="auto"
								className="wrap-break-word whitespace-pre-wrap"
							>
								{message.text}
							</span>
							{message.attachments && (
								<div className="flex flex-wrap gap-1.5 pt-2">
									{message.attachments.map((attachment) => (
										<Badge
											key={
												attachment.fileLocation ??
												attachment.fileName
											}
											variant="outline"
											className="max-w-48"
											title={attachment.fileName}
										>
											<PaperclipIcon aria-hidden />
											<span className="min-w-0 truncate">
												{attachment.fileName}
											</span>
										</Badge>
									))}
								</div>
							)}
						</BubbleContent>
					</Bubble>
					<MessageFooter className={MESSAGE_ACTIONS_CLASS}>
						<ModelChatActionButton
							label="Copy prompt"
							icon={CopyIcon}
							onClick={copy}
						/>
					</MessageFooter>
				</MessageContent>
			</Message>
		);
	}

	const isEmptyStream = message.isStreaming && !message.text;

	return (
		<Message data-testid={`model-chat-message-output-${message.id}`}>
			<MessageContent className="min-w-0">
				{message.thinking && (
					<ChatReasoning
						thinking={message.thinking}
						isStreaming={message.isStreaming ?? false}
					/>
				)}

				{message.toolCalls?.map((toolCall) => (
					<ChatToolCallRow
						key={toolCall.id}
						name={toolCall.name}
						status={
							toolCall.output === undefined
								? "running"
								: "completed"
						}
					/>
				))}

				<Bubble variant="ghost">
					<BubbleContent>
						{isEmptyStream ? (
							<ChatGeneratingIndicator active />
						) : (
							<Markdown
								dir="auto"
								className="wrap-anywhere"
								copyableCode
							>
								{message.text}
							</Markdown>
						)}
					</BubbleContent>
				</Bubble>

				{!message.isStreaming && (
					<MessageFooter className={MESSAGE_ACTIONS_CLASS}>
						<ModelChatActionButton
							label="Copy response"
							icon={CopyIcon}
							onClick={copy}
						/>
						<ModelChatActionButton
							label="Regenerate response"
							icon={RefreshCwIcon}
							disabled={isBusy}
							onClick={() => onRewrite(message.id)}
						/>
						<FeedbackButtons
							messageId={message.id}
							onFeedbackCall={onFeedback}
							initialValue={feedback}
						/>
						{message.tokens ? (
							<Muted className="px-2 text-xs">
								{message.tokens} tokens
							</Muted>
						) : null}
					</MessageFooter>
				)}
			</MessageContent>
		</Message>
	);
};
