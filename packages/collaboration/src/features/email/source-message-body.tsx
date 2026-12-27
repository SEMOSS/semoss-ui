import { P, Small } from "@semoss/ui/typography";
import { cn } from "@semoss/ui/utils";
import { EmailAttachmentReferences } from "./email-attachment-references";
import { EmailBody } from "./email-body";
import { teamsHtml } from "./email-html";
import type { DisplayBody } from "./message-body";

/** Source-specific rendering; every HTML path sanitizes immediately before insertion. */
export function SourceMessageBody({
	body,
	channel,
	title,
	presentation,
	showAttachments = true,
}: {
	body: DisplayBody;
	channel: string;
	title: string;
	presentation?: "inline" | "reader";
	/** Native attachment lists supplied by a host replace display-only references. */
	showAttachments?: boolean;
}) {
	return (
		<div
			className={cn(
				"min-w-0",
				channel === "teams" || presentation === "reader"
					? "space-y-2"
					: "space-y-6",
			)}
		>
			{body.contentType === "html" ? (
				channel === "teams" ? (
					<div
						className="[&_a]:text-primary min-w-0 overflow-x-auto leading-relaxed break-words [&_[data-mention]]:font-semibold [&_a]:underline [&_blockquote]:border-l-2 [&_blockquote]:pl-3 [&_code]:font-mono [&_li]:ml-5 [&_ol]:list-decimal [&_p]:my-2 [&_pre]:overflow-x-auto [&_pre]:whitespace-pre-wrap [&_td]:border [&_td]:p-2 [&_th]:border [&_th]:p-2 [&_ul]:list-disc"
						// biome-ignore lint/security/noDangerouslySetInnerHtml: teamsHtml returns an allowlisted, sanitized fragment with no source CSS or media.
						dangerouslySetInnerHTML={{
							__html: teamsHtml(body.content),
						}}
					/>
				) : (
					<EmailBody
						html={body.content}
						title={title}
						presentation={presentation}
					/>
				)
			) : (
				<P
					className={cn(
						"break-words whitespace-pre-wrap",
						channel !== "teams" && "max-w-prose leading-relaxed",
					)}
				>
					{body.content}
				</P>
			)}
			{showAttachments && body.attachments?.length ? (
				channel === "teams" ? (
					body.attachments.map((attachment, index) => (
						<Small
							// biome-ignore lint/suspicious/noArrayIndexKey: display-only names can repeat and carry no identity, so the position is part of the key
							key={`${index}:${attachment.name}`}
							className="text-muted-foreground block"
						>
							{attachment.name} — open in Teams
						</Small>
					))
				) : (
					<EmailAttachmentReferences attachments={body.attachments} />
				)
			) : null}
			{body.isTruncated && (
				<Small className="text-warning block">
					Original formatting is too large to display. Showing source
					text.
				</Small>
			)}
		</div>
	);
}
