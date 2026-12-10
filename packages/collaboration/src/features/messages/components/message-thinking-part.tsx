import { ChevronDown, Sparkles } from "lucide-react";
import { useLayoutEffect, useRef, useState } from "react";
import {
	Collapsible,
	CollapsibleContent,
	CollapsibleTrigger,
} from "@semoss/ui/collapsible";
import { Markdown } from "@semoss/ui/markdown";
import { Spinner } from "@semoss/ui/spinner";
import { Muted } from "@semoss/ui/typography";
import { cn } from "@semoss/ui/utils";
import { useFollowScroll } from "../hooks/use-follow-scroll";
import { useStreamingText } from "../hooks/use-streaming-text";
import { thoughtHeading } from "../utils/thought-heading";
import { MESSAGE_PROSE_CLASS_NAME } from "./message-prose.styles";

/** Live reasoning that folds away when complete, without hiding keyboard focus. */
export function MessageThinkingPart({
	text,
	isStreaming = false,
	shouldFlush = false,
}: {
	text: string;
	isStreaming?: boolean;
	shouldFlush?: boolean;
}) {
	const [isOpen, setIsOpen] = useState(isStreaming);
	const [hasContentFocus, setHasContentFocus] = useState(false);
	const { displayedText, isRevealing } = useStreamingText({
		text,
		isStreaming,
		shouldFlush,
	});
	const isActive = isStreaming || isRevealing;
	const heading = thoughtHeading(displayedText);
	const scroll = useFollowScroll({
		resetKey: isActive ? "live" : "settled",
		initialFollow: isActive,
	});
	const wasActive = useRef(isActive);
	const pendingCollapse = useRef(false);

	useLayoutEffect(() => {
		if (wasActive.current !== isActive) {
			wasActive.current = isActive;
			pendingCollapse.current = !isActive;
			if (isActive) setIsOpen(true);
		}
		if (pendingCollapse.current && !hasContentFocus) {
			pendingCollapse.current = false;
			setIsOpen(false);
		}
	}, [isActive, hasContentFocus]);

	return (
		<Collapsible
			open={isOpen}
			onOpenChange={(open) => {
				pendingCollapse.current = false;
				setIsOpen(open);
			}}
			className="border-border/50 bg-muted/20 min-w-0 rounded-xl border"
		>
			<CollapsibleTrigger className="hover:bg-muted/50 focus-visible:outline-ring flex min-h-10 w-full items-center gap-2 rounded-xl px-3 py-2 text-start transition-colors duration-150 focus-visible:outline-2 motion-reduce:transition-none">
				{isActive ? (
					<Spinner
						aria-hidden="true"
						className="text-muted-foreground size-4 motion-reduce:animate-none"
					/>
				) : (
					<Sparkles
						aria-hidden="true"
						className="text-muted-foreground size-4"
					/>
				)}
				<Muted className="min-w-0 flex-1 text-sm wrap-anywhere">
					{heading ? `Thinking \u00b7 ${heading}` : "Thinking"}
				</Muted>
				<ChevronDown
					aria-hidden="true"
					className={cn(
						"text-muted-foreground size-4 transition-transform duration-200 ease-out motion-reduce:transition-none",
						isOpen && "rotate-180",
					)}
				/>
			</CollapsibleTrigger>
			<CollapsibleContent
				className="h-(--collapsible-panel-height) overflow-hidden transition-[height] duration-200 ease-out data-ending-style:h-0 data-starting-style:h-0 motion-reduce:transition-none"
				onFocusCapture={() => setHasContentFocus(true)}
				onBlurCapture={(event) => {
					if (
						!(event.relatedTarget instanceof Node) ||
						!event.currentTarget.contains(event.relatedTarget)
					)
						setHasContentFocus(false);
				}}
			>
				<section
					ref={scroll.viewportRef}
					className="focus-visible:outline-ring max-h-40 overflow-auto px-3 pb-3 focus-visible:outline-2 focus-visible:-outline-offset-2"
					aria-label="Thinking details"
					// biome-ignore lint/a11y/noNoninteractiveTabindex: bounded reasoning needs keyboard scrolling
					tabIndex={0}
				>
					<div ref={scroll.contentRef}>
						<Markdown
							dir="auto"
							className={cn(
								MESSAGE_PROSE_CLASS_NAME,
								"text-muted-foreground",
							)}
						>
							{displayedText}
						</Markdown>
					</div>
				</section>
			</CollapsibleContent>
		</Collapsible>
	);
}
