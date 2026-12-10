import { FileText, Paperclip } from "lucide-react";
import { P, Small } from "@semoss/ui/typography";

/** Display-only attachments without a downloadable native attachment identity. */
export function EmailAttachmentReferences({
	attachments,
	provider = "Outlook",
}: {
	attachments: { name: string }[];
	provider?: string;
}) {
	if (!attachments.length) return null;
	return (
		<section
			aria-label="Attachments"
			className="border-border space-y-3 border-t pt-4"
		>
			<Small className="flex items-center gap-2 font-medium">
				<Paperclip className="size-4" aria-hidden="true" />
				Attachments · {attachments.length}
			</Small>
			<ul className="grid min-w-0 gap-2">
				{attachments.map((attachment, index) => (
					<li
						// biome-ignore lint/suspicious/noArrayIndexKey: display-only names can repeat and carry no identity, so the position is part of the key
						key={`${index}:${attachment.name}`}
						className="border-border bg-muted/20 flex min-w-0 items-center gap-3 rounded-xl border p-3"
					>
						<FileText
							className="text-muted-foreground size-5 shrink-0"
							aria-hidden="true"
						/>
						<P className="min-w-0 text-sm break-words">
							{attachment.name}
							<span className="text-muted-foreground">
								{" "}
								— open in {provider}
							</span>
						</P>
					</li>
				))}
			</ul>
		</section>
	);
}
