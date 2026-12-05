import { getI18n } from "@semoss/i18n";
import { exportMarkdownDocument, submitLlmFeedback } from "@semoss/sdk";
import { download } from "@semoss/sdk/react";
import { isToolCallSettled } from "../tool-call/tool-call-status";
import type { ResponsePixelMessage } from "./message.types";
import { AbstractMessageStore } from "./message-abstract.store";
import type { ResponseMessageData } from "./message-map";

/**
 * A response from the model, or the room's hidden root: a view over its entry
 * in the room. Make one with `room.createMessage`.
 */
export class ResponseMessageStore extends AbstractMessageStore<ResponseMessageData> {
	/** Tells a response from an input message. */
	readonly type = "OUTPUT";

	/** Whether the model is still working on it. */
	get isThinking(): boolean {
		return this.getSnapshot().isThinking;
	}

	/** The user's rating; only for messages the model wrote. */
	get feedback(): ResponseMessageData["feedback"] {
		return this.getSnapshot().feedback;
	}

	/** Whether the conversation above it is compacted. */
	get conversationCompactedAbove(): boolean {
		return this.getSnapshot().conversationCompactedAbove;
	}

	/** Whether its conversation is being compacted now. */
	get isCompacting(): boolean {
		return this.getSnapshot().isCompacting;
	}

	/**
	 * Mark the model as working on the response, or done.
	 *
	 * @param isThinking - Whether it is working.
	 */
	setIsThinking = (isThinking: boolean): void => {
		this.merge({ isThinking });
	};

	/**
	 * Append a message part during streaming
	 *
	 * Merges consecutive parts of the same type (TEXT or THINKING) or adds
	 * a new part if the type differs from the last part.
	 *
	 * @param part - The message part to append (TEXT or THINKING)
	 */
	savePart = (part: ResponsePixelMessage["parts"][number]): void => {
		if (part.type !== "TEXT" && part.type !== "THINKING") {
			return;
		}
		this.room.updateMessageParts<ResponseMessageData["parts"]>(
			this.key,
			(parts) => {
				const last = parts[parts.length - 1];
				if (part.type === "TEXT" && last?.type === "TEXT") {
					return [
						...parts.slice(0, -1),
						{
							...last,
							text: last.text + part.text,
							uiText: last.uiText + part.uiText,
						},
					];
				}
				if (part.type === "THINKING" && last?.type === "THINKING") {
					return [
						...parts.slice(0, -1),
						{ ...last, thinking: last.thinking + part.thinking },
					];
				}
				return [...parts, part];
			},
		);
	};

	/**
	 * Set whether the conversation above this message is compacted.
	 *
	 * @param compacted - Whether it is.
	 */
	setConversationCompactedAbove = (compacted: boolean): void => {
		this.merge({ conversationCompactedAbove: compacted });
	};

	/**
	 * Set whether this message's conversation is being compacted.
	 *
	 * @param compacting - Whether it is.
	 */
	setIsCompacting = (compacting: boolean): void => {
		this.merge({ isCompacting: compacting });
	};

	/**
	 * Save the user's rating of the response.
	 *
	 * @param rating - True for thumbs up, false for down, null to clear it.
	 * @param feedbackText - A comment; unused for now.
	 */
	recordFeedback = async (
		rating: boolean | null,
		feedbackText = "",
	): Promise<void> => {
		const room = this.room;

		// a failed save throws to the caller and leaves the rating as it was
		await room.runRoomRequest(
			(insightId) =>
				submitLlmFeedback(insightId, {
					roomId: room.roomId,
					messageId: this.id,
					rating,
					feedbackText,
				}),
			{ showLoading: false },
		);

		this.merge({
			feedback: rating === null ? null : { rating, feedbackText },
		});
	};

	/**
	 * Download the response's text as a Word or PDF document.
	 *
	 * @param format - The document's format.
	 * @throws When the response has no text or the server makes no file.
	 */
	downloadResponse = async (format: "word" | "pdf"): Promise<void> => {
		// Extract text from all TEXT parts
		const text = this.parts
			.filter((part) => part.type === "TEXT")
			.map((part) => part.text)
			.join("");

		if (!text) throw new Error(getI18n().t("chat:download.noContent"));

		const appName = this.room.chatOptions.appName || "Chat";
		const document = await this.room.runRoomRequest(
			(insightId) =>
				exportMarkdownDocument(
					insightId,
					text,
					`${appName} Response Export`,
					format,
				),
			{ showLoading: false },
		);

		if (document.operationType === null) {
			throw new Error(getI18n().t("sidebar:download.noResponse"));
		}
		if (document.fileKey === null) {
			throw new Error(
				getI18n().t("sidebar:download.generateFailed", {
					format: format.toUpperCase(),
				}),
			);
		}
		download(this.room.insightId, document.fileKey);
	};

	/**
	 * Whether the message has anything worth rendering — non-whitespace text,
	 * media, a tool call, or a subagent. An empty response (e.g. the placeholder
	 * the backend commits after a stopped tool phase) has none. A subagent
	 * counts so an agent run that opens with one shows while it is thinking.
	 */
	get hasVisibleContent(): boolean {
		return this.parts.some(
			(part) =>
				(part.type === "TEXT" &&
					part.text.replace(/[\s\u00AD\u200B-\u200D\u2060]/g, "")
						.length > 0) ||
				part.type === "MEDIA" ||
				part.type === "TOOL_CALL" ||
				part.type === "SUBAGENT",
		);
	}

	/** Whether this response includes any tool calls, finished or not. */
	get hasTools(): boolean {
		return this.parts.some((part) => part.type === "TOOL_CALL");
	}

	/**
	 * Whether this response should fold up into the one before it instead
	 * of rendering as its own block — see room-messages.tsx. True once it
	 * has tool calls and nothing else worth showing on its own.
	 */
	get shouldFoldUp(): boolean {
		return (
			this.hasTools &&
			!this.parts.some(
				(part) =>
					(part.type === "TEXT" && part.text.length > 0) ||
					(part.type === "THINKING" && part.thinking.length > 0) ||
					part.type === "MEDIA" ||
					part.type === "SUBAGENT",
			)
		);
	}

	/** Whether any of its tool calls has yet to run or is running. */
	get hasUnfinishedTools(): boolean {
		return this.parts.some((part) => {
			if (part.type !== "TOOL_CALL") {
				return false;
			}
			const tool = this.room.getTool(part.toolCall.id);
			return !!tool && !isToolCallSettled(tool.status);
		});
	}
}
