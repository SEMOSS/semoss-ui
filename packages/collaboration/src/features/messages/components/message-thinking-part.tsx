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
							{heading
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
				</TraceCollapsibleContent>
			</TraceCollapsible>
		</Trace>
	);
}
