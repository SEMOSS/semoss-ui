import { ArrowRight } from "lucide-react";
import { Badge } from "@semoss/ui/badge";
import { Button } from "@semoss/ui/button";
import { Spinner } from "@semoss/ui/spinner";
import type { OnboardingStepProps } from "./onboarding-step-props";
import {
	Failure,
	formatCount,
	LoadingCards,
	ProgressRing,
	StepActions,
	StepHeader,
} from "./onboarding-ui";
import { useFinishSetup } from "./use-finish-setup";
import { useTopicFiling } from "./use-topic-filing";

/** Show the saved topic profiles and the confirmed filing result before opening Work. */
export function FilingStep({ actions, onBack, eyebrow }: OnboardingStepProps) {
	const {
		review,
		job,
		isLoading,
		isRetrying,
		ready,
		partial,
		error,
		canRetryFiling,
		retryFiling,
		refresh,
	} = useTopicFiling(actions);
	const running = job?.status === "running";
	const noTopics =
		review?.appliedRevision === review?.revision &&
		review?.result.topics.length === 0;
	const counts = job?.counts.topics;
	const topics =
		counts && typeof counts === "object"
			? (counts as Record<string, unknown>)
			: {};
	const title = ready
		? noTopics
			? "Setup saved without topics"
			: "Your Work is ready"
		: running
			? "Filing your mail"
			: isLoading
				? "Checking your saved setup"
				: review?.appliedRevision === review?.revision && review
					? "Your topics are saved"
					: "Check your topic setup";
	const { isFinishing, finish } = useFinishSetup(actions);
	return (
		<>
			<StepHeader eyebrow={eyebrow} title={title}>
				{ready && noTopics
					? "Your mail stays available in Work. You can add topics later."
					: ready
						? partial
							? "Your saved topics are ready, and most of your mail is filed."
							: "Your saved topics are ready, and the filing result is confirmed."
						: "We are checking the filing job for the topic review you saved."}
			</StepHeader>
			{isLoading && (
				<LoadingCards label="Checking the saved review and its filing job..." />
			)}
			{running && !isLoading && (
				<div
					className="flex flex-col items-center gap-3"
					aria-live="polite"
				>
					<ProgressRing value={job.progress}>
						<span className="text-muted-foreground text-xs tabular-nums">
							{formatCount(job.counts.done)} of{" "}
							{formatCount(job.counts.total)}
						</span>
					</ProgressRing>
					<p className="text-muted-foreground text-sm">
						Matching sorted threads to your topics...
					</p>
				</div>
			)}
			{review &&
				review.appliedRevision === review.revision &&
				review.result.topics.length > 0 && (
					<section aria-label="Saved topics" className="space-y-3">
						<p className="text-sm font-medium">Saved topics</p>
						<ul className="space-y-3">
							{review.result.topics.map((topic) => (
								<li
									key={topic.id}
									className="space-y-1 rounded-xl border p-4"
								>
									<p className="font-medium break-words">
										{topic.name}
									</p>
									{topic.description && (
										<p className="text-muted-foreground text-sm break-words whitespace-pre-wrap">
											{topic.description}
										</p>
									)}
									{topic.short !== topic.name && (
										<Badge
											variant="outline"
											className="whitespace-normal"
										>
											Navigation label: {topic.short}
										</Badge>
									)}
								</li>
							))}
						</ul>
					</section>
				)}
			{((ready && !noTopics) || partial) && (
				<output className="text-muted-foreground block text-sm">
					This filing pass placed {formatCount(topics.filed)} threads
					under your topics.
					{Number(topics.asked ?? 0) > 0
						? ` ${formatCount(topics.asked)} still need your confirmation.`
						: ""}
				</output>
			)}
			{error && (
				<Failure
					error={error}
					onRetry={canRetryFiling || isRetrying ? undefined : refresh}
				/>
			)}
			<StepActions onBack={running || isRetrying ? undefined : onBack}>
				{canRetryFiling && (
					<Button
						variant="outline"
						onClick={() => {
							void retryFiling();
						}}
						disabled={isRetrying}
					>
						{isRetrying && <Spinner />}Retry filing
					</Button>
				)}
				<Button
					onClick={() => {
						if (ready) void finish();
					}}
					disabled={!ready || isFinishing}
				>
					Open Work
					<ArrowRight className="size-4" aria-hidden="true" />
				</Button>
			</StepActions>
		</>
	);
}
