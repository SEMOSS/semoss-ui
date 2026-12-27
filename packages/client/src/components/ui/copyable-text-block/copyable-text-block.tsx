import { Copy } from "lucide-react";
import type { ReactElement, ReactNode } from "react";
import { Button } from "@semoss/ui/button";
import { toast } from "@semoss/ui/toast";
import { cn } from "@semoss/ui/utils";
import { copyTextToClipboard } from "@semoss/utility/clipboard";

/** Props for {@link CopyableTextBlock}. */
export interface CopyableTextBlockProps {
	/** What the text is, named in the block's header and to screen readers. */
	title: string;
	/** The text, or null when there is none. */
	text: string | null;
	/** What the block says in place of the text when there is none. */
	emptyText: string;
	/** What the toast says once the text is copied. */
	copiedMessage: string;
	/**
	 * The text drawn another way, such as a JSON tree, shown in place of it. Copy
	 * still copies the text.
	 */
	children?: ReactNode;
	/** More buttons for the text, shown before Copy. */
	actions?: ReactNode;
	/**
	 * Whether the block fills the height its container gives it; left out, it
	 * grows with its text up to a set height.
	 */
	isFill?: boolean;
}

/**
 * Monospace text in a framed block, such as what a job's run returned or the
 * pixel the job runs. A header band names the text and holds Copy and any
 * other buttons for it. The text scrolls inside the block, which keyboards can
 * reach to scroll it.
 */
export const CopyableTextBlock = ({
	title,
	text,
	emptyText,
	copiedMessage,
	children,
	actions,
	isFill = false,
}: CopyableTextBlockProps): ReactElement => (
	<div
		className={cn(
			"bg-card flex min-w-0 flex-col overflow-hidden rounded-lg border",
			isFill && "min-h-0 flex-1",
		)}
	>
		<div className="bg-muted flex min-h-10 shrink-0 flex-wrap items-center justify-between gap-2 border-b py-1 ps-3 pe-1">
			<span className="text-sm font-medium">{title}</span>
			{text !== null ? (
				<div className="flex flex-wrap items-center gap-1">
					{actions}
					<Button
						type="button"
						variant="ghost"
						size="sm"
						onClick={() =>
							void copyTextToClipboard(text, {
								onSuccess: () =>
									toast.add({
										type: "success",
										title: copiedMessage,
									}),
								onError: (message) =>
									toast.add({
										type: "error",
										title: message,
									}),
							})
						}
					>
						<Copy className="size-4" aria-hidden />
						Copy
					</Button>
				</div>
			) : null}
		</div>
		{text !== null ? (
			<section
				aria-label={title}
				// biome-ignore lint/a11y/noNoninteractiveTabindex: a scrollable region must be focusable
				tabIndex={0}
				className={cn(
					"focus-visible:outline-ring min-w-0 overflow-auto p-3 focus-visible:outline-2 focus-visible:-outline-offset-2",
					isFill ? "min-h-0 flex-1" : "max-h-72",
				)}
			>
				{children ?? (
					<pre className="font-mono text-xs break-all whitespace-pre-wrap">
						{text}
					</pre>
				)}
			</section>
		) : (
			<p className="text-muted-foreground p-3 text-sm">{emptyText}</p>
		)}
	</div>
);
