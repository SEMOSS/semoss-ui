import { Paperclip, Send, X } from "lucide-react";
import { type ReactNode, useContext, useEffect, useRef, useState } from "react";
import { TeamsConversation } from "@semoss/connectors";
import { Alert, AlertDescription, Button, Spinner } from "@semoss/ui/next";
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

const TEAMS_PURPLE = "bg-[#5b5fc7] text-white hover:bg-[#4f52b2]";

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
					className="max-h-60 max-w-full rounded"
				/>
			))}
			{message.files.length > 0 && (
				<ul className="flex flex-wrap gap-1.5">
					{message.files.map((name) => (
						<li
							key={name}
							className="bg-muted/50 flex max-w-full items-center gap-1 rounded border px-2 py-0.5 text-xs"
						>
							<Paperclip
								aria-hidden="true"
								className="size-3 shrink-0"
							/>
							<span className="truncate">{name}</span>
						</li>
					))}
				</ul>
			)}
			{!hasText &&
				pictures.length === 0 &&
				message.files.length === 0 && (
					<span className="text-muted-foreground">
						{message.imageIds.length
							? "[image]"
							: "No message text."}
					</span>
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
			className="bg-muted/30 min-h-0 flex-1 overflow-y-auto"
		>
			<div className="flex min-h-full flex-col justify-end gap-3 p-3">
				{history.isLoading ? (
					<output className="text-muted-foreground block text-xs">
						Loading recent messages...
					</output>
				) : count === 0 ? (
					<p className="text-muted-foreground text-xs">
						No recent messages with them here yet.
					</p>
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
					<span className="text-muted-foreground">To</span>
				)}
				{!recipientPicker &&
					(to.length ? (
						to.map((person) => (
							<span
								key={person}
								className="border-border bg-muted/40 inline-block max-w-full truncate rounded-full border px-2.5 py-0.5"
							>
								{person}
							</span>
						))
					) : (
						<span className="text-muted-foreground">
							{chatId ? "An existing Teams chat" : "No one named"}
						</span>
					))}
			</div>
			<RecentMessages history={history} images={images} />
			<div className="border-border bg-background flex shrink-0 flex-col gap-3 border-t p-3">
				{/* biome-ignore lint/a11y/noStaticElementInteractions: dropping files is a shortcut to the Attach button */}
				<div
					className="max-h-[40vh] min-w-0 overflow-y-auto"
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
													<span
														key={mention}
														className="rounded bg-[#5b5fc7]/15 px-1.5 text-sm"
													>
														@{mention}
													</span>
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
												className="placeholder:text-muted-foreground block max-h-60 w-full resize-none overflow-y-auto bg-transparent text-sm leading-relaxed break-words whitespace-pre-wrap outline-none"
												placeholder="Type a message"
											/>
										)}
										{attachments.items.length > 0 && (
											<ul className="flex flex-wrap items-start gap-2 pt-2">
												{attachments.items.map(
													(item) => (
														<li
															key={item.id}
															className="bg-background/60 relative flex max-w-full items-center gap-1 rounded border border-[#5b5fc7]/30 p-1 text-xs"
														>
															{item.kind ===
																"image" &&
															item.preview ? (
																<img
																	src={
																		item.preview
																	}
																	alt={
																		item.name
																	}
																	className="max-h-24 max-w-48 rounded"
																/>
															) : (
																<span className="flex items-center gap-1 px-1">
																	<Paperclip
																		aria-hidden="true"
																		className="size-3 shrink-0"
																	/>
																	<span className="truncate">
																		{
																			item.name
																		}
																	</span>
																</span>
															)}
															{item.status ===
																"uploading" && (
																<Spinner
																	aria-hidden="true"
																	className="size-3"
																/>
															)}
															{item.status ===
																"error" && (
																<span className="text-destructive">
																	{item.error}
																</span>
															)}
															<button
																type="button"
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
																className="hover:bg-muted rounded p-0.5"
															>
																<X
																	aria-hidden="true"
																	className="size-3"
																/>
															</button>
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
														className="bg-background/60 flex max-w-full items-center gap-1 rounded border border-[#5b5fc7]/30 px-2 py-0.5 text-xs"
													>
														<Paperclip
															aria-hidden="true"
															className="size-3 shrink-0"
														/>
														<span className="truncate">
															{name}
														</span>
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
															className="bg-background/60 flex max-w-full items-center gap-1 rounded border border-[#5b5fc7]/30 px-2 py-0.5 text-xs"
														>
															<Paperclip
																aria-hidden="true"
																className="size-3 shrink-0"
															/>
															<span className="truncate">
																{attachmentNames[
																	index
																] ||
																	url
																		.split(
																			"/",
																		)
																		.pop() ||
																	"File"}
															</span>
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
							size="sm"
							disabled={busy !== null}
							onClick={() => fileInput.current?.click()}
						>
							<Paperclip
								aria-hidden="true"
								className="size-3.5"
							/>
							Attach
						</Button>
						<span className="text-muted-foreground text-xs">
							{isHtml
								? "Sends as you. Nothing goes out until you press Send."
								: "Type to edit. Cmd/Ctrl+Enter sends. Nothing goes out until you send."}
						</span>
					</div>
					<div className="flex gap-2">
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
							className={TEAMS_PURPLE}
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
