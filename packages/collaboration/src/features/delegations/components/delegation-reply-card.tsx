import { CircleSlash, MessageSquareReply } from "lucide-react";
import { cn } from "@semoss/ui/utils";
import { buildInitials } from "@semoss/utility";
import { MessageMarkdown } from "@/features/messages/components/message-markdown";
import type { DelegationReply } from "@/features/messages/types/message";
import { FileChip } from "./file-chip";

const HEADLINE: Record<DelegationReply["outcome"], string> = {
	RESPONDED: "replied to your request",
	DECLINED: "declined your request",
	CANCELLED: "was sent your request; you withdrew it",
	UNANSWERED: "did not answer your request",
};

/** A person's answer to a delegated request, shown as their reply rather than agent text. */
export function DelegationReplyCard({ reply }: { reply: DelegationReply }) {
	const answered = reply.outcome === "RESPONDED";
	const Icon = answered ? MessageSquareReply : CircleSlash;

	return (
		<div
			className={cn(
				"bg-card overflow-hidden rounded-lg border",
				answered ? "border-primary/30" : "border-dashed",
			)}
		>
			<header className="bg-sidebar flex items-center gap-2.5 border-b px-3 py-2">
				<span
					aria-hidden="true"
					className="border-primary/20 bg-accent text-primary inline-flex size-7 shrink-0 items-center justify-center rounded-full border text-xs font-medium"
				>
					{buildInitials(reply.assignee) || "?"}
				</span>
				<p className="min-w-0 flex-1 truncate text-sm">
					<span className="font-semibold">{reply.assignee}</span>{" "}
					<span className="text-muted-foreground">
						{HEADLINE[reply.outcome]}
					</span>
				</p>
				<Icon
					aria-hidden="true"
					className={cn(
						"size-4 shrink-0",
						answered ? "text-primary" : "text-muted-foreground",
					)}
				/>
			</header>
			{reply.question && (
				<p className="text-muted-foreground line-clamp-2 border-b px-3 py-2 text-xs wrap-break-word">
					<span className="font-medium">You asked:</span>{" "}
					{reply.question}
				</p>
			)}
			{reply.text && (
				<div className="px-3 py-3">
					<MessageMarkdown text={reply.text} isStreaming={false} />
				</div>
			)}
			{reply.files && reply.files.length > 0 && (
				<ul
					aria-label="Files sent back"
					className="flex flex-wrap gap-2 border-t px-3 py-2"
				>
					{reply.files.map((file) => (
						<li key={file.path}>
							<FileChip file={file} />
						</li>
					))}
				</ul>
			)}
		</div>
	);
}
