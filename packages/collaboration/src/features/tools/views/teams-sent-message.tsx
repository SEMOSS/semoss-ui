import { ExternalLink } from "lucide-react";
import { useContext } from "react";
import type { ToolViewProps } from "@semoss/shared";
import { useOptionalCollaborationSession } from "@/features/collaboration/state/collaboration-session.context";
import { RoomEmailContext } from "@/features/room-email/room-email.context";
import { RecentMessages } from "./teams-send-approval";
import { parseToolResult, resultRecord, resultText } from "./tool-result-data";
import { useTeamsChatHistory } from "./use-teams-chat-history";
import { useTeamsChatImages } from "./use-teams-chat-images";

/** A Teams message that has gone out, shown in its chat with the sent message at the bottom. */
export function TeamsSentMessage({ call }: ToolViewProps) {
	const profile = useOptionalCollaborationSession()?.state.liveProfile;
	const insight = useContext(RoomEmailContext)?.session.insight;
	const actions = insight?.actions;
	const result = resultRecord(parseToolResult(call.result));
	const chatId = resultText(result?.chatId) || undefined;
	const history = useTeamsChatHistory(actions, chatId, [], profile);
	const images = useTeamsChatImages(
		actions,
		insight?.insightId,
		history.chatId,
		history.messages,
	);
	const webUrl = resultText(result?.webUrl);
	return (
		<div className="flex h-full min-h-[24rem] min-w-0 flex-col">
			<div className="border-border flex min-w-0 shrink-0 flex-wrap items-center gap-2 border-b px-3 py-2 text-sm">
				<span className="text-muted-foreground">To</span>
				{history.people.length ? (
					history.people.map((person) => (
						<span
							key={person}
							className="border-border bg-muted/40 inline-block max-w-full truncate rounded-full border px-2.5 py-0.5"
						>
							{person}
						</span>
					))
				) : (
					<span className="text-muted-foreground">
						{chatId === "48:notes" ? "You" : "This chat"}
					</span>
				)}
				{webUrl && (
					<a
						href={webUrl}
						target="_blank"
						rel="noreferrer"
						className="text-primary ml-auto inline-flex items-center gap-1 text-xs hover:underline"
					>
						Open in Teams
						<ExternalLink aria-hidden="true" className="size-3" />
					</a>
				)}
			</div>
			<RecentMessages
				history={history}
				images={images}
				sentId={resultText(result?.id) || undefined}
			/>
		</div>
	);
}
