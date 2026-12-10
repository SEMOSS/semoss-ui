import { P } from "@semoss/ui/typography";
import { linkLabel, textParts } from "../message-text";

// plain text; only http(s) links become anchors
export function MessageText({ text }: { text: string }) {
	return (
		<P className="leading-relaxed break-words whitespace-pre-wrap">
			{textParts(text).map((part, index) =>
				part.kind === "link" ? (
					<a
						// biome-ignore lint/suspicious/noArrayIndexKey: parts are positional and never reorder
						key={index}
						href={part.href}
						target="_blank"
						rel="noreferrer"
						title={part.href}
						className="text-primary break-all underline underline-offset-2"
					>
						{linkLabel(part.href)}
					</a>
				) : (
					part.text
				),
			)}
		</P>
	);
}
