import { Small } from "@semoss/ui/typography";
import { cn } from "@semoss/ui/utils";

/** Props for {@link ToolTextBlock}. */
interface ToolTextBlockProps {
	/** What the text is, such as "New contents". */
	label: string;
	/** The text, shown as is. */
	children: string;
	/** Let the block grow taller, for a sidebar tab with room to spare. */
	isTall?: boolean;
}

/**
 * A labelled block of preformatted text, such as a file's new contents or a
 * tool's result. Long text scrolls inside the block.
 */
export const ToolTextBlock = ({
	label,
	children,
	isTall = false,
}: ToolTextBlockProps) => (
	<div className="flex min-w-0 flex-col gap-1">
		<Small className="text-muted-foreground">{label}</Small>
		<pre
			className={cn(
				"border-border bg-muted/50 overflow-auto rounded-md border p-2 font-mono text-xs break-words whitespace-pre-wrap",
				isTall ? "max-h-96" : "max-h-48",
			)}
		>
			{children}
		</pre>
	</div>
);
