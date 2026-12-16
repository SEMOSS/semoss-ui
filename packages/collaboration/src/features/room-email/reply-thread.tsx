import { ChevronRight } from "lucide-react";
import { dateLabel } from "@/features/collaboration/date-label";
import type { WorkspaceMessage } from "@/features/collaboration/state/collaboration.types";
import { hasDisplayContent } from "@/features/email/email-html";
import { SourceMessageBody } from "@/features/email/source-message-body";

interface ReplyThreadProps {
	/** The emails the owner may read, oldest first. */
	messages: WorkspaceMessage[];
	/** The email being answered; it opens, the rest stay folded. */
	answeredId: string;
	/** A forward carries one email, so only that one is shown. */
	isForward?: boolean;
}

const SNIPPET_CHARS = 120;

function snippet(text: string): string {
	const line = text.replace(/\s+/g, " ").trim();
	return line.length > SNIPPET_CHARS
		? `${line.slice(0, SNIPPET_CHARS)}...`
		: line;
}

/** The thread under a reply or forward draft, so the owner sees what they answer while they write. */
export function ReplyThread({
	messages,
	answeredId,
	isForward = false,
}: ReplyThreadProps) {
	const shown = (
		isForward ? messages.filter((item) => item.id === answeredId) : messages
	)
		.slice()
		.reverse();
	if (!shown.some((item) => item.id === answeredId)) return null;
	return (
		<section
			aria-label={isForward ? "Forwarded email" : "Email thread"}
			className="border-border mx-4 mt-3 mb-2 shrink-0 border-t pt-2"
		>
			<h4 className="text-muted-foreground pb-1 text-sm font-medium">
				{isForward
					? "Forwarded email"
					: shown.length > 1
						? `Thread: ${shown.length} emails`
						: "Email you are replying to"}
			</h4>
			<ul className="divide-border/60 divide-y">
				{shown.map((item) => (
					<li key={item.id}>
						<details
							className="group py-1.5"
							open={item.id === answeredId}
						>
							<summary className="flex min-h-8 cursor-pointer list-none items-baseline gap-2 text-sm [&::-webkit-details-marker]:hidden">
								<ChevronRight
									aria-hidden="true"
									className="text-muted-foreground size-3.5 shrink-0 translate-y-0.5 transition-transform group-open:rotate-90"
								/>
								<span className="shrink-0 font-medium">
									{item.fromName ||
										item.fromAddress ||
										"Participant"}
								</span>
								{item.at && (
									<span className="text-muted-foreground shrink-0">
										{dateLabel(item.at)}
									</span>
								)}
								{item.id === answeredId && !isForward && (
									<span className="bg-muted text-muted-foreground shrink-0 rounded px-1.5 text-xs">
										Replying to this
									</span>
								)}
								<span className="text-muted-foreground min-w-0 truncate group-open:hidden">
									{snippet(item.text)}
								</span>
							</summary>
							<div className="mt-1 max-h-72 overflow-y-auto pl-5 text-sm">
								<ThreadBody message={item} />
							</div>
						</details>
					</li>
				))}
			</ul>
		</section>
	);
}

/** The email as it was sent (its formatting and links), else the cleaned text. */
function ThreadBody({ message }: { message: WorkspaceMessage }) {
	const display = message.displayBody;
	const hasBody =
		display &&
		(display.contentType === "html"
			? hasDisplayContent(display.content, "email")
			: Boolean(display.content.trim()));
	return (
		<SourceMessageBody
			key={message.id}
			body={
				hasBody && display
					? display
					: {
							contentType: "text",
							content:
								message.text || "No message text is available.",
						}
			}
			channel="email"
			title={`Email from ${message.fromName || message.fromAddress || "Participant"}`}
			presentation="reader"
			showAttachments={false}
		/>
	);
}
