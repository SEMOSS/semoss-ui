import type { ReactElement } from "react";
import { cn } from "@semoss/ui/utils";

/** Props for {@link ServedModelLogBlock}. */
export interface ServedModelLogBlockProps {
	/** What the lines are, for screen readers, such as "Log of the weight download" */
	label: string;
	lines: readonly string[];
	/** Class for the region, such as its height */
	className?: string;
}

/**
 * Log lines in a labelled region of their own, which scrolls when they are
 * long and which keyboards can reach to scroll it.
 */
export function ServedModelLogBlock({
	label,
	lines,
	className,
}: ServedModelLogBlockProps): ReactElement {
	return (
		<section
			aria-label={label}
			// biome-ignore lint/a11y/noNoninteractiveTabindex: a scrollable region must be focusable
			tabIndex={0}
			className={cn(
				"bg-muted text-foreground focus-visible:outline-ring overflow-auto rounded-md border p-3 focus-visible:outline-2",
				className,
			)}
		>
			<pre className="font-mono text-xs break-all whitespace-pre-wrap">
				{lines.length > 0 ? lines.join("\n") : "No lines yet."}
			</pre>
		</section>
	);
}
