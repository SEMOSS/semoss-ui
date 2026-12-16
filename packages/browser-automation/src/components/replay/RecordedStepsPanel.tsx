import { useEffect, useRef } from "react";
import { SCROLL_SCREEN_PERCENT } from "../../domain/scroll";
import type { RemoteBrowserRecordedStep } from "../../types/browserEvents";
import { stepPresentation } from "./step-presentation";

function recordedStepValue(step: RemoteBrowserRecordedStep): string | null {
	const type = step.type?.toUpperCase();
	if (type === "TYPE") return "••••••";
	if (type === "NAVIGATE" && step.url) return step.url;
	if (type === "KEY" && step.key) return step.key;
	if (type === "CLICK") return step.role || null;
	if (type === "SELECTED-TEXT-CONTEXT" || type === "CONTEXT") {
		return "Extract selected website text (optional)";
	}
	if (type === "WHEEL" || type === "SCROLL") {
		const delta = step.deltaY ?? 0;
		const height = step.viewport?.height ?? 0;
		const percentage = height
			? Math.max(1, Math.round((Math.abs(delta) / height) * 100))
			: SCROLL_SCREEN_PERCENT;
		return `${delta < 0 ? "Up" : "Down"} ${percentage}% of screen`;
	}
	return null;
}

/** Follows incoming events in the recording timeline. */
export function RecordedStepsPanel({
	steps,
	isRecording,
}: {
	steps: RemoteBrowserRecordedStep[];
	isRecording: boolean;
}) {
	const last = useRef<HTMLLIElement>(null);
	useEffect(() => {
		if (steps.length) last.current?.scrollIntoView({ block: "nearest" });
	}, [steps.length]);
	if (!steps.length)
		return (
			<p className="text-muted-foreground p-6 text-center text-sm">
				{isRecording
					? "Interact with the browser to see recorded steps."
					: "Start recording to preview captured steps."}
			</p>
		);
	const occurrences = new Map<string, number>();
	return (
		<ol className="px-4 py-2">
			{steps.map((step, index) => {
				const { Icon, label } = stepPresentation(step.type);
				const value = recordedStepValue(step);
				const key = `${step.timestamp}-${step.type}`;
				const occurrence = (occurrences.get(key) ?? 0) + 1;
				occurrences.set(key, occurrence);
				return (
					<li
						key={`${key}-${occurrence}`}
						ref={index === steps.length - 1 ? last : null}
						className="motion-safe:animate-in motion-safe:fade-in before:border-border relative flex items-start gap-3 pb-5 before:absolute before:top-8 before:bottom-0 before:left-4 before:border-l last:before:hidden"
					>
						<span className="bg-primary/10 text-primary grid size-8 shrink-0 place-items-center rounded-full">
							<Icon className="size-4" />
						</span>
						<div className="min-w-0 flex-1 pt-1">
							<div className="text-sm font-medium">{label}</div>
							{value && (
								<div className="text-muted-foreground mt-1 text-xs wrap-anywhere">
									{value}
								</div>
							)}
						</div>
						<span className="text-muted-foreground pt-1 text-xs tabular-nums">
							{index + 1}
						</span>
					</li>
				);
			})}
		</ol>
	);
}
