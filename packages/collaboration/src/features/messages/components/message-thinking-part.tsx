import { Sparkles } from "lucide-react";
import { useLayoutEffect, useRef, useState } from "react";
import { Markdown } from "@semoss/ui/markdown";
import {
	Trace,
	TraceCollapsible,
	TraceCollapsibleContent,
	TraceCollapsibleTrigger,
	TraceIcon,
	TraceLine,
	TraceTitle,
} from "@semoss/ui/trace";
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
		<Trace>
			<TraceCollapsible
				open={isOpen}
				onOpenChange={(open) => {
					pendingCollapse.current = false;
					setIsOpen(open);
				}}
			>
				<TraceCollapsibleTrigger>
					<TraceLine status={isActive ? "running" : "done"}>
						<TraceIcon>
							<Sparkles />
						</TraceIcon>
						<TraceTitle className="wrap-anywhere">
							{heading && heading !== "Thinking"
								? `Thinking \u00b7 ${heading}`
								: "Thinking"}
						</TraceTitle>
					</TraceLine>
				</TraceCollapsibleTrigger>
				<TraceCollapsibleContent
					className="ps-3"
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
				</TraceCollapsibleContent>
			</TraceCollapsible>
		</Trace>
	);
}
