import { FileText, Paperclip } from "lucide-react";
import { useContext, useRef, useState } from "react";
import { FILE_PANEL_EVENTS, getFilePanelScope } from "@semoss/panels";
import { Alert, AlertDescription } from "@semoss/ui/alert";
import { P, Small } from "@semoss/ui/typography";
import type { WorkspaceMessage } from "@/features/collaboration/state/collaboration.types";
import { stageMailAttachment } from "@/features/connectors/api/microsoft";
import type {
	SourceAttachment,
	StagedSourceAttachment,
} from "@/features/connectors/types";
import type { RoomSource } from "@/features/rooms/source-import/room-source";
import {
	sendsAsText,
	stageThreadAttachment,
} from "@/features/thread-assistant/api/thread-attachments";
import { ToolWorkbenchContext } from "@/features/tools/tool-workbench.context";
import { type RoomEmailSession, useRoomEmail } from "./room-email.context";

/**
 * Copy one of the source email's files into the room's folder.
 *
 * @param session - The room.
 * @param threadId - The room's source thread.
 * @param messageId - The email the file is on.
 * @param attachment - The file.
 * @param includeText - Also write a text copy of an Office or mail file.
 * @returns The staged file.
 */
export function stageSourceAttachment(
	session: RoomEmailSession,
	threadId: string,
	messageId: string,
	attachment: SourceAttachment,
	includeText: boolean,
): Promise<StagedSourceAttachment> {
	const { actions, insightId } = session.insight;
	// Brain mail is read under the thread's rules; imported mail through Outlook
	return attachment.messageId
		? stageThreadAttachment(
				actions,
				insightId,
				threadId,
				attachment,
				includeText,
			)
		: stageMailAttachment(
				actions,
				insightId,
				messageId,
				attachment.id,
				attachment.name,
				includeText,
			);
}

interface RoomSourceAttachmentsProps {
	source: Pick<RoomSource, "threadId" | "kind">;
	message: WorkspaceMessage;
	attachments: SourceAttachment[];
}

/** Source email files open in the room: copied into its folder, then shown in the dock. */
export function RoomSourceAttachments({
	source,
	message,
	attachments,
}: RoomSourceAttachmentsProps) {
	const { session } = useRoomEmail();
	const workbench = useContext(ToolWorkbenchContext);
	const [pending, setPending] = useState<string | null>(null);
	const [error, setError] = useState<string | null>(null);
	// one copy per attachment; reopening reuses it
	const staged = useRef(new Map<string, string>());
	if (!attachments.length) return null;
	const canOpen = Boolean(workbench) && source.kind !== "sample";

	async function open(attachment: SourceAttachment): Promise<void> {
		if (!workbench || pending) return;
		const key = JSON.stringify([message.id, attachment.id]);
		setError(null);
		let path = staged.current.get(key);
		if (!path) {
			setPending(attachment.id);
			try {
				const file = await stageSourceAttachment(
					session,
					source.threadId,
					message.id,
					attachment,
					sendsAsText(attachment.name),
				);
				path = `/${file.filePath}`;
				staged.current.set(key, path);
				workbench.store
					.getState()
					.events.actions.emit(FILE_PANEL_EVENTS.FILES_CHANGED, {
						scope: getFilePanelScope({
							type: "INSIGHT",
							insightId: session.insight.insightId,
						}),
						paths: [path],
					});
			} catch (cause: unknown) {
				setError(
					cause instanceof Error
						? cause.message
						: "The attachment could not be opened.",
				);
				return;
			} finally {
				setPending(null);
			}
		}
		workbench.openFile(path, attachment.name);
	}

	return (
		<section
			aria-label="Attachments"
			className="border-border space-y-3 border-t pt-4"
		>
			<Small className="flex items-center gap-2 font-medium">
				<Paperclip className="size-4" aria-hidden="true" />
				Attachments ({attachments.length})
			</Small>
			<ul className="grid min-w-0 gap-2">
				{attachments.map((attachment) => {
					const content = (
						<>
							<FileText
								className="text-muted-foreground size-5 shrink-0"
								aria-hidden="true"
							/>
							<span className="min-w-0 flex-1 text-sm break-words">
								{attachment.name}
								{pending === attachment.id ? (
									<span className="text-muted-foreground">
										{" "}
										- Opening...
									</span>
								) : (
									!attachment.isFile && (
										<span className="text-muted-foreground">
											{" "}
											- linked file, open in Outlook
										</span>
									)
								)}
							</span>
						</>
					);
					return (
						<li key={`${attachment.id}:${attachment.name}`}>
							{canOpen && attachment.isFile ? (
								<button
									type="button"
									className="border-border bg-muted/20 hover:bg-muted/40 focus-visible:outline-ring flex w-full min-w-0 items-center gap-3 rounded-xl border p-3 text-left focus-visible:outline-2 disabled:opacity-60"
									aria-label={`Open ${attachment.name}`}
									disabled={pending !== null}
									onClick={() => void open(attachment)}
								>
									{content}
								</button>
							) : (
								<div className="border-border bg-muted/20 flex min-w-0 items-center gap-3 rounded-xl border p-3">
									{content}
								</div>
							)}
						</li>
					);
				})}
			</ul>
			{error && (
				<Alert variant="destructive">
					<AlertDescription>
						<P>{error}</P>
					</AlertDescription>
				</Alert>
			)}
		</section>
	);
}
