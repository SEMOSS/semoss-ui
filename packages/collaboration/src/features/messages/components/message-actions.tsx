import { Check, Copy, Mail, MessageSquare } from "lucide-react";
import { useContext, useEffect, useId, useState } from "react";
import { useTranslation } from "@semoss/i18n";
import { Button } from "@semoss/ui/button";
import { toast } from "@semoss/ui/toast";
import { copyTextToClipboard } from "@semoss/utility";
import { draftText } from "@/features/email/email-html";
import { RoomEmailContext } from "@/features/room-email/room-email.context";
import { ROOM_TEAMS_COMPOSE_PANEL_TYPE } from "@/features/room-email/room-teams-compose-panel";
import { ToolWorkbenchContext } from "@/features/tools/tool-workbench.context";
import { readResponseAttachment } from "../api/read-response-attachment";
import type { ConversationMessage } from "../types/message";
import {
	type OwnedMessagePart,
	ownedMessageParts,
} from "../utils/message-presentation";
import { prepareResponseShare } from "../utils/response-share";

const actionButtonClass =
	"text-muted-foreground text-xs has-[>svg]:px-1.5 pointer-coarse:min-h-11";

/** Persistent actions below a response, in the normal document and focus order. */
export function MessageActions({
	message,
	parts = ownedMessageParts(message),
}: {
	/** The response that owns these actions. */
	message: ConversationMessage;
	/** Includes visible continuations grouped into this response. */
	parts?: OwnedMessagePart[];
}) {
	const { t } = useTranslation("room");
	const room = useContext(RoomEmailContext);
	const workbench = useContext(ToolWorkbenchContext);
	const emailTriggerId = useId();
	const teamsTriggerId = useId();
	const [hasCopied, setHasCopied] = useState(false);
	const responseParts = parts.flatMap(({ message: owner, part }) =>
		owner.role === "assistant" && part.type === "text" && part.text.trim()
			? [part]
			: [],
	);
	const text =
		message.delegationReply?.text ??
		message.delegationRequest?.question ??
		responseParts.map((part) => part.text).join("\n\n");
	useEffect(() => {
		if (!hasCopied) return;
		const timer = window.setTimeout(() => setHasCopied(false), 1500);
		return () => window.clearTimeout(timer);
	}, [hasCopied]);

	async function handleCopy(): Promise<void> {
		try {
			await copyTextToClipboard(text);
			setHasCopied(true);
		} catch {
			setHasCopied(false);
			toast.add({
				type: "error",
				title: "Could not copy this response.",
			});
		}
	}

	const hasActions = message.role === "assistant" && !!text.trim();
	if (!hasActions) return null;
	const canShare =
		!message.delegationReply &&
		!message.delegationRequest &&
		![message, ...parts.map(({ message: owner }) => owner)].some(
			({ live }) => live && live.phase !== "completed",
		) &&
		!responseParts.some(({ state }) => state === "active");
	function responseShare() {
		// Prefer the answer after the last tool so status updates stay in the conversation.
		const lastToolIndex = parts.reduce(
			(last, { part }, index) => (part.type === "tool" ? index : last),
			-1,
		);
		const answer = parts
			.slice(lastToolIndex + 1)
			.flatMap(({ message: owner, part }) =>
				owner.role === "assistant" &&
				part.type === "text" &&
				part.text.trim()
					? [part]
					: [],
			);
		const body = (answer.length ? answer : responseParts)
			.map(({ text, contentFormat }) =>
				contentFormat === "html-v1"
					? draftText(text, "html", true)
					: text,
			)
			.join("\n\n");
		return prepareResponseShare(body);
	}

	return (
		<div className="flex flex-wrap items-center gap-1">
			<Button
				type="button"
				data-testid="message-actions-copy-button"
				variant="ghost"
				size="sm"
				className={actionButtonClass}
				onClick={handleCopy}
			>
				{hasCopied ? (
					<Check aria-hidden="true" />
				) : (
					<Copy aria-hidden="true" />
				)}
				<span className="inline-grid text-start">
					<span
						aria-hidden="true"
						className="invisible col-start-1 row-start-1"
					>
						Copied
					</span>
					<span className="col-start-1 row-start-1">
						{hasCopied ? "Copied" : "Copy"}
						{!hasCopied && (
							<span className="sr-only"> response</span>
						)}
					</span>
				</span>
			</Button>
			{canShare && room && workbench && (
				<>
					<Button
						id={emailTriggerId}
						type="button"
						variant="ghost"
						size="sm"
						className={actionButtonClass}
						onClick={() => {
							const { body, attachments } = responseShare();
							const draft = room.store.requestEmailDraft({
								id: JSON.stringify([
									"response-email",
									message.id,
								]),
								mode: "new",
								body,
							});
							if (attachments.length) {
								const release = room.session.retain();
								void draft
									.addAgentAttachments(
										"response-files",
										attachments,
										(file) =>
											readResponseAttachment(
												room.session.insight,
												file,
												workbench.agentId,
											),
									)
									.finally(release);
							}
							room.openDraft(draft.seed.id, emailTriggerId);
						}}
					>
						<Mail aria-hidden="true" />
						{t("responseShare.email")}
					</Button>
					<Button
						id={teamsTriggerId}
						type="button"
						variant="ghost"
						size="sm"
						className={actionButtonClass}
						onClick={() => {
							const { body, attachments } = responseShare();
							workbench.store
								.getState()
								.layout.actions.selectPanel(
									ROOM_TEAMS_COMPOSE_PANEL_TYPE,
									{
										messageId: message.id,
										body,
										attachments,
									},
									{ name: t("responseShare.teamsTitle") },
								);
							workbench.openWorkbench(undefined, teamsTriggerId);
						}}
					>
						<MessageSquare aria-hidden="true" />
						{t("responseShare.teams")}
					</Button>
				</>
			)}
			<output className="sr-only">
				{hasCopied ? "Response copied" : ""}
			</output>
		</div>
	);
}
