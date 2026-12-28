import { Inbox, Link2 } from "lucide-react";
import { MessageMarkdown } from "@/features/messages/components/message-markdown";
import type { DelegationRequest } from "@/features/messages/types/message";
import { FileChip } from "./file-chip";

/** The request a delegation room was made for, shown as the requester's ask. */
export function DelegationRequestCard({
	request,
}: {
	request: DelegationRequest;
}) {
	return (
		<div className="border-primary/30 bg-card overflow-hidden rounded-lg border">
			<header className="bg-sidebar flex items-center gap-2.5 border-b px-3 py-2">
				<Inbox
					aria-hidden="true"
					className="text-primary size-4 shrink-0"
				/>
				<p className="min-w-0 flex-1 truncate text-sm">
					<span className="font-semibold">{request.requester}</span>{" "}
					<span className="text-muted-foreground">
						asked you for help
					</span>
				</p>
				{request.dueAt && (
					<span className="bg-warning/10 text-warning shrink-0 rounded-sm px-2 py-0.5 text-xs font-medium">
						Due {request.dueAt}
					</span>
				)}
			</header>
			<div className="flex flex-col gap-3 px-3 py-3 text-sm">
				<p className="leading-6 font-semibold wrap-break-word whitespace-pre-wrap">
					{request.question}
				</p>
				{request.context && (
					<div>
						<p className="text-muted-foreground text-xs font-medium">
							Context
						</p>
						<MessageMarkdown
							text={request.context}
							isStreaming={false}
						/>
					</div>
				)}
				{request.responseFormat && (
					<div>
						<p className="text-muted-foreground text-xs font-medium">
							What they want back
						</p>
						<p className="leading-6 wrap-break-word whitespace-pre-wrap">
							{request.responseFormat}
						</p>
					</div>
				)}
			</div>
			{request.files && request.files.length > 0 && (
				<div className="border-t px-3 py-2">
					<p className="text-muted-foreground mb-1.5 text-xs">
						Files (your own copies)
					</p>
					<ul
						aria-label="Files sent with the request"
						className="flex flex-wrap gap-2"
					>
						{request.files.map((file) => (
							<li key={file.path}>
								<FileChip file={file} />
							</li>
						))}
					</ul>
				</div>
			)}
			{request.links && request.links.length > 0 && (
				<div className="border-t px-3 py-2">
					<p className="text-muted-foreground mb-1.5 text-xs">
						Links (open at the source; access is controlled there)
					</p>
					<ul
						aria-label="Linked documents"
						className="flex flex-wrap gap-2"
					>
						{request.links.map((link) => (
							<li key={link.url}>
								<a
									href={link.url}
									target="_blank"
									rel="noreferrer"
									title={link.url}
									className="bg-background text-primary hover:bg-accent inline-flex max-w-64 items-center gap-1.5 rounded-md border px-2 py-1 text-xs"
								>
									<Link2
										aria-hidden="true"
										className="size-3.5 shrink-0"
									/>
									<span className="truncate">
										{link.title || link.url}
									</span>
								</a>
							</li>
						))}
					</ul>
				</div>
			)}
			<p className="bg-sidebar text-muted-foreground border-t px-3 py-2 text-xs">
				Work on it here with your agent. When you're ready, ask it to
				send your answer back to {request.requester}; you'll confirm
				exactly what goes.
			</p>
		</div>
	);
}
