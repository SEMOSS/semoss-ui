import { Paperclip, Send, X } from "lucide-react";
import { type ReactNode, useContext, useEffect, useRef, useState } from "react";
import { TeamsConversation } from "@semoss/connectors";
import { Alert, AlertDescription } from "@semoss/ui/alert";
import {
	Attachment,
	AttachmentAction,
	AttachmentActions,
	AttachmentContent,
	AttachmentDescription,
	AttachmentMedia,
	AttachmentTitle,
} from "@semoss/ui/attachment";
import { Badge } from "@semoss/ui/badge";
import { Button } from "@semoss/ui/button";
import { Spinner } from "@semoss/ui/spinner";
import { Muted } from "@semoss/ui/typography";
import { personPhotoUrl } from "@/features/collaboration/api/person-photo";
import { dateLabel } from "@/features/collaboration/date-label";
import { useOptionalCollaborationSession } from "@/features/collaboration/state/collaboration-session.context";
import { SourceMessageBody } from "@/features/email/source-message-body";
import { RoomEmailContext } from "@/features/room-email/room-email.context";
import { listArgument, teamsMessageHtml } from "./teams-message-html";
import {
	type TeamsResponseFile,
	useTeamsAttachments,
} from "./use-teams-attachments";
import {
	type ChatHistory,
	type ChatHistoryMessage,
	useTeamsChatHistory,
} from "./use-teams-chat-history";
import { useTeamsChatImages, withoutImages } from "./use-teams-chat-images";

/** What one past message says and shows: its text, and the pictures pasted into it. */
function MessageContent({
	message,
	pictures,
}: {
	message: ChatHistoryMessage;
	pictures: string[];
}) {
	const html = message.html ? withoutImages(message.html) : undefined;
	const hasText = html
		? html.replace(/<[^>]*>/g, "").trim() !== ""
		: message.body.trim() !== "" && message.imageIds.length === 0;
	return (
		<div className="space-y-2">
			{hasText && (
				<SourceMessageBody
					body={
						html
							? { contentType: "html", content: html }
							: { contentType: "text", content: message.body }
					}
					channel="teams"
					title="Teams message"
				/>
			)}
			{pictures.map((src) => (
				<img
					key={src}
					src={src}
					alt="Pasted into the message"
					className="max-h-60 max-w-full rounded-xl"
				/>
			))}
			{message.files.length > 0 && (
				<ul className="flex flex-wrap gap-1.5">
					{message.files.map((name) => (
						<li key={name} className="flex max-w-full">
							<Attachment size="xs">
								<AttachmentMedia>
									<Paperclip aria-hidden="true" />
								</AttachmentMedia>
								<AttachmentContent>
									<AttachmentTitle>{name}</AttachmentTitle>
								</AttachmentContent>
							</Attachment>
						</li>
					))}
				</ul>
			)}
			{!hasText &&
				pictures.length === 0 &&
				message.files.length === 0 && (
					<Muted>
						{message.imageIds.length
							? "[image]"
							: "No message text."}
					</Muted>
				)}
		</div>
	);
}

/** The conversation, filling the panel with the newest message at the bottom, as Teams lays it out. */
export function RecentMessages({
	history,
	images,
	sentId,
}: {
	history: ChatHistory;
	images: Record<string, string[]>;
	/** The message just sent, which is marked. */
	sentId?: string;
}) {
	const list = useRef<HTMLDivElement>(null);
	const count = history.messages.length;
	const imageCount = Object.values(images).reduce(
		(total, urls) => total + urls.length,
		0,
	);
	// the newest message sits at the bottom, next to the new one; a picture arriving moves it
	// biome-ignore lint/correctness/useExhaustiveDependencies: both counts only say when the list grew
	useEffect(() => {
		if (list.current) list.current.scrollTop = list.current.scrollHeight;
	}, [count, imageCount]);
	return (
		<div
			ref={list}
			role="log"
			aria-label="Recent messages"
			className="bg-control min-h-0 flex-1 overflow-y-auto"
		>
			<div className="flex min-h-full flex-col justify-end gap-3 p-3">
				{history.isLoading ? (
					<output className="flex items-center gap-2">
						<Spinner aria-hidden="true" />
						<Muted>Loading recent messages...</Muted>
					</output>
				) : count === 0 ? (
					<Muted>No recent messages with them here yet.</Muted>
				) : (
					<TeamsConversation
						messages={history.messages.map((message) => ({
							id: message.id,
							author: message.fromName,
							photoUrl: message.fromEmail
								? personPhotoUrl(message.fromEmail)
								: undefined,
							time: message.at
								? dateLabel(message.at)
								: undefined,
							isOwn: message.isOwn,
							badge: message.id === sentId ? "Sent" : undefined,
							children: (
								<MessageContent
									message={message}
									pictures={images[message.id] ?? []}
								/>
							),
						}))}
					/>
				)}
			</div>
		</div>
	);
}

/** The room's Teams composer, shared by tool approvals and messages started by the user. */
export function TeamsMessageComposer({
	args,
	onSend,
	onCancel,
	recipientPicker,
	responseFiles,
}: {
	args: Record<string, unknown>;
	onSend: (editedArguments?: Record<string, unknown>) => Promise<void>;
	onCancel?: () => Promise<void>;
	/** Manual messages choose their recipients. Approval messages display the proposed destination. */
	recipientPicker?: (disabled: boolean) => ReactNode;
	responseFiles?: TeamsResponseFile[];
}) {
	const profile = useOptionalCollaborationSession()?.state.liveProfile;
	const isHtml = args.html === true || args.html === "true";
	const chatId =
		typeof args.chatId === "string" && args.chatId
			? args.chatId
			: undefined;
	const recipients = listArgument(args.recipients);
	const mentions = listArgument(args.mentions);
	const attachmentUrls = listArgument(args.attachmentUrls);
	const attachmentNames = listArgument(args.attachmentNames);
	const agentImagePaths = listArgument(args.imagePaths);
	// files and pictures the assistant named, which go along as they are
	const agentFileNames = [
		...agentImagePaths,
		...listArgument(args.filePaths),
	].map((path) => path.split(/[\\/]/).pop() || path);
	const session = useContext(RoomEmailContext)?.session;
	const insight = session?.insight;
	const actions = insight?.actions;
	const attachments = useTeamsAttachments(
		actions,
		insight?.insightId,
		responseFiles,
	);
	const fileInput = useRef<HTMLInputElement>(null);
	const history = useTeamsChatHistory(actions, chatId, recipients, profile);
	const images = useTeamsChatImages(
		actions,
		insight?.insightId,
		history.chatId,
		history.messages,
	);
	const to = recipients.length ? recipients : history.people;
	const [text, setText] = useState(
		typeof args.message === "string" ? args.message : "",
	);
	const [busy, setBusy] = useState<"send" | "decline" | null>(null);
	const [error, setError] = useState<string | null>(null);
	const sending = useRef(false);
	const canSend =
		busy === null &&
		(!recipientPicker || Boolean(chatId) || recipients.length > 0) &&
		!attachments.isUploading &&
		(isHtml ||
			text.trim() !== "" ||
			attachmentUrls.length > 0 ||
			agentFileNames.length > 0 ||
			attachments.hasContent);
	const send = async (): Promise<void> => {
		if (!canSend || sending.current) return;
		sending.current = true;
		setBusy("send");
		setError(null);
		const release = session?.retain();
		try {
			// files reach OneDrive only now, when the owner sends
			const added = await attachments.prepare();
			const hasAdded =
				added.imagePaths.length > 0 || added.attachmentUrls.length > 0;
			const withAdded = hasAdded
				? {
						...args,
						imagePaths: [...agentImagePaths, ...added.imagePaths],
						attachmentUrls: [
							...attachmentUrls,
							...added.attachmentUrls,
						],
						attachmentNames: [
							...attachmentUrls.map(
								(_, index) => attachmentNames[index] ?? "",
							),
							...added.attachmentNames,
						],
					}
				: args;
			await onSend(
				isHtml
					? hasAdded
						? withAdded
						: undefined
					: {
							...withAdded,
							message: teamsMessageHtml(text),
							html: true,
						},
			);
		} catch (cause) {
			setError(
				cause instanceof Error
					? cause.message
					: "The message could not be sent. Try again.",
			);
			setBusy(null);
		} finally {
			release?.();
			sending.current = false;
		}
	};
	const decline = async (): Promise<void> => {
		if (busy) return;
		setBusy("decline");
		setError(null);
		try {
			await onCancel?.();
		} catch (cause) {
			setError(
				cause instanceof Error
					? cause.message
					: "The message could not be cancelled. Try again.",
			);
			setBusy(null);
		}
	};
	const name = profile?.name || "You";
	return (
		<div
			className="flex h-full min-h-0 min-w-0 flex-col overflow-y-auto"
			aria-busy={busy !== null}
		>
			<div className="border-border flex min-w-0 shrink-0 flex-wrap items-center gap-2 border-b px-3 py-2 text-sm">
				{recipientPicker ? (
					recipientPicker(busy !== null)
				) : (
					<Muted>To</Muted>
				)}
				{!recipientPicker &&
					(to.length ? (
						to.map((person) => (
							<Badge
								key={person}
								variant="secondary"
								className="max-w-full"
							>
								<span className="truncate">{person}</span>
							</Badge>
						))
					) : (
						<Muted>
							{chatId ? "An existing Teams chat" : "No one named"}
						</Muted>
					))}
			</div>
			<RecentMessages history={history} images={images} />
			<div className="border-border flex shrink-0 flex-col gap-3 border-t p-3">
				{/* biome-ignore lint/a11y/noStaticElementInteractions: dropping files is a shortcut to the Attach button */}
				<div
					className="max-h-72 min-w-0 overflow-y-auto"
					onDragOver={(event) => event.preventDefault()}
					onDrop={(event) => {
						if (event.dataTransfer.files.length === 0) return;
						event.preventDefault();
						attachments.add(Array.from(event.dataTransfer.files));
					}}
				>
					<TeamsConversation
						messages={[
							{
								id: "draft",
								author: name,
								photoUrl: profile?.email
									? personPhotoUrl(profile.email)
									: undefined,
								time: "not sent yet",
								isOwn: true,
								isDraft: true,
								children: (
									<>
										{mentions.length > 0 && (
											<div className="flex flex-wrap gap-1 pb-1">
												{mentions.map((mention) => (
													<Badge
														key={mention}
														variant="secondary"
													>
														@{mention}
													</Badge>
												))}
											</div>
										)}
										{isHtml ? (
											<SourceMessageBody
												body={{
													contentType: "html",
													content:
														typeof args.message ===
														"string"
															? args.message
															: "",
												}}
												channel="teams"
												title="Teams message"
											/>
										) : (
											<textarea
												aria-label="Message"
												value={text}
												disabled={busy !== null}
												rows={Math.min(
													16,
													Math.max(
														3,
														text.split("\n")
															.length + 1,
													),
												)}
												onChange={(event) =>
													setText(event.target.value)
												}
												onPaste={(event) => {
													// a pasted picture or file joins the message, as in Teams
													const files = Array.from(
														event.clipboardData
															.files,
													);
													if (files.length === 0)
														return;
													event.preventDefault();
													attachments.add(files);
												}}
												onKeyDown={(event) => {
													if (
														event.key === "Enter" &&
														(event.metaKey ||
															event.ctrlKey)
													) {
														event.preventDefault();
														void send();
													}
												}}
												className="placeholder:text-muted-foreground block field-sizing-content max-h-60 w-full resize-none overflow-y-auto bg-transparent text-sm leading-relaxed break-words whitespace-pre-wrap outline-none"
												placeholder="Type a message"
											/>
										)}
										{attachments.items.length > 0 && (
											<ul className="flex flex-wrap items-start gap-2 pt-2">
												{attachments.items.map(
													(item) => (
														<li
															key={item.id}
															className="flex max-w-full"
														>
															<Attachment
																size="xs"
																state={
																	item.status ===
																	"ready"
																		? "done"
																		: item.status
																}
															>
																<AttachmentMedia
																	variant={
																		item.kind ===
																			"image" &&
																		item.preview
																			? "image"
																			: "icon"
																	}
																>
																	{item.kind ===
																		"image" &&
																	item.preview ? (
																		<img
																			src={
																				item.preview
																			}
																			alt=""
																		/>
																	) : (
																		<Paperclip aria-hidden="true" />
																	)}
																</AttachmentMedia>
																<AttachmentContent>
																	<AttachmentTitle>
																		{
																			item.name
																		}
																	</AttachmentTitle>
																	{item.status ===
																		"error" && (
																		<AttachmentDescription>
																			{
																				item.error
																			}
																		</AttachmentDescription>
																	)}
																</AttachmentContent>
																<AttachmentActions>
																	{item.status ===
																		"uploading" && (
																		<Spinner aria-hidden="true" />
																	)}
																	<AttachmentAction
																		aria-label={`Remove ${item.name}`}
																		disabled={
																			busy !==
																			null
																		}
																		onClick={() =>
																			attachments.remove(
																				item.id,
																			)
																		}
																	>
																		<X aria-hidden="true" />
																	</AttachmentAction>
																</AttachmentActions>
															</Attachment>
														</li>
													),
												)}
											</ul>
										)}
										{agentFileNames.length > 0 && (
											<ul className="flex flex-wrap gap-1.5 pt-2">
												{agentFileNames.map((name) => (
													<li
														key={name}
														className="flex max-w-full"
													>
														<Attachment size="xs">
															<AttachmentMedia>
																<Paperclip aria-hidden="true" />
															</AttachmentMedia>
															<AttachmentContent>
																<AttachmentTitle>
																	{name}
																</AttachmentTitle>
															</AttachmentContent>
														</Attachment>
													</li>
												))}
											</ul>
										)}
										{attachmentUrls.length > 0 && (
											<ul className="flex flex-wrap gap-1.5 pt-2">
												{attachmentUrls.map(
													(url, index) => (
														<li
															key={url}
															className="flex max-w-full"
														>
															<Attachment size="xs">
																<AttachmentMedia>
																	<Paperclip aria-hidden="true" />
																</AttachmentMedia>
																<AttachmentContent>
																	<AttachmentTitle>
																		{attachmentNames[
																			index
																		] ||
																			url
																				.split(
																					"/",
																				)
																				.pop() ||
																			"File"}
																	</AttachmentTitle>
																</AttachmentContent>
															</Attachment>
														</li>
													),
												)}
											</ul>
										)}
									</>
								),
							},
						]}
					/>
				</div>
				{error && (
					<Alert variant="destructive">
						<AlertDescription>{error}</AlertDescription>
					</Alert>
				)}
				<div className="flex flex-wrap items-center justify-between gap-2">
					<div className="flex min-w-0 flex-wrap items-center gap-2">
						<input
							ref={fileInput}
							type="file"
							multiple
							hidden
							aria-label="Attach files"
							onChange={(event) => {
								attachments.add(
									Array.from(event.target.files ?? []),
								);
								event.target.value = "";
							}}
						/>
						<Button
							type="button"
							variant="outline"
							disabled={busy !== null}
							onClick={() => fileInput.current?.click()}
						>
							<Paperclip aria-hidden="true" />
							Attach
						</Button>
						<Muted>
							{isHtml
								? "Sends as you. Nothing goes out until you press Send."
								: "Type to edit. Cmd/Ctrl+Enter sends. Nothing goes out until you send."}
						</Muted>
					</div>
					<div className="ms-auto flex shrink-0 gap-2">
						{onCancel && (
							<Button
								type="button"
								variant="outline"
								disabled={busy !== null}
								onClick={() => void decline()}
							>
								{busy === "decline"
									? "Cancelling..."
									: "Don't send"}
							</Button>
						)}
						<Button
							type="button"
							disabled={!canSend}
							onClick={() => void send()}
						>
							{busy === "send" ? (
								<Spinner
									aria-hidden="true"
									className="size-4"
								/>
							) : (
								<Send aria-hidden="true" className="size-4" />
							)}
							{busy === "send" ? "Sending..." : "Send"}
						</Button>
					</div>
				</div>
			</div>
		</div>
	);
}
