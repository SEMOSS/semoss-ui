import { ChevronDown, Sparkles } from "lucide-react";
import { useLayoutEffect, useRef, useState } from "react";
import {
	Collapsible,
	CollapsibleContent,
	CollapsibleTrigger,
	cn,
	Markdown,
	Muted,
	Spinner,
} from "@semoss/ui/next";
import { useFollowScroll } from "../hooks/use-follow-scroll";
import { useStreamingText } from "../hooks/use-streaming-text";
import { thoughtHeading } from "../utils/thought-heading";
import { MESSAGE_PROSE_CLASS_NAME } from "./message-prose.styles";

/** Live reasoning that folds away when complete, without hiding keyboard focus. */
export function MessageThinkingPart({
	text,
	isStreaming = false,
	shouldFlush = false,
	stage,
	keepOpen = false,
}: {
	text: string;
	isStreaming?: boolean;
	shouldFlush?: boolean;
	/** Header fallback when the reasoning has no heading of its own. */
	stage?: string;
	/** Newest reasoning of a working turn stays open and on its latest line. */
	keepOpen?: boolean;
}) {
	const [isOpen, setIsOpen] = useState(isStreaming || keepOpen);
	const [hasContentFocus, setHasContentFocus] = useState(false);
	const { displayedText, isRevealing } = useStreamingText({
		text,
		isStreaming,
		shouldFlush,
	});
	const isActive = isStreaming || isRevealing;
	const isLive = isActive || keepOpen;
	const heading = thoughtHeading(displayedText) ?? stage;
	const scroll = useFollowScroll({
		resetKey: isLive ? "live" : "settled",
		initialFollow: isLive,
	});
	const wasActive = useRef(isLive);
	const pendingCollapse = useRef(false);

	useLayoutEffect(() => {
		if (wasActive.current !== isLive) {
			wasActive.current = isLive;
			pendingCollapse.current = !isLive;
			if (isLive) setIsOpen(true);
		}
		if (pendingCollapse.current && !hasContentFocus) {
			pendingCollapse.current = false;
			setIsOpen(false);
		}
	}, [isLive, hasContentFocus]);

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
					{heading && heading !== "Thinking"
						? `Thinking \u00b7 ${heading}`
						: "Thinking"}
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
				className="data-[state=closed]:animate-collapsible-up data-[state=open]:animate-collapsible-down overflow-hidden duration-200 ease-out motion-reduce:animate-none"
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
					className={cn(
						"focus-visible:outline-ring overflow-auto px-3 pb-3 focus-visible:outline-2 focus-visible:-outline-offset-2",
						// live: a short rolling window fading in from the top; settled: room to read
						isLive
							? "max-h-24 [mask-image:linear-gradient(to_bottom,transparent,black_1.25rem)]"
							: "max-h-40",
					)}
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
