"use client";

import { Progress as ProgressPrimitive } from "@base-ui/react/progress";
import { cn } from "@/lib/utils";

/**
 * A progress bar on Base UI's `Progress`. Children (a `ProgressLabel` and `ProgressValue`) form
 * the label row 6px above the track, which is drawn for you. Pass `value={null}` for the
 * indeterminate state: a pulsing third-width bar in the middle of the track.
 */
function Progress({
	className,
	children,
	value,
	...props
}: ProgressPrimitive.Root.Props) {
	return (
		<ProgressPrimitive.Root
			value={value}
			data-slot="progress"
			className={cn("flex flex-wrap gap-x-3 gap-y-1.5", className)}
			{...props}
		>
			{children}
			<ProgressTrack>
				<ProgressIndicator />
			</ProgressTrack>
		</ProgressPrimitive.Root>
	);
}

/** The board's track: an h-1.5 (6px) `muted` pill. */
function ProgressTrack({ className, ...props }: ProgressPrimitive.Track.Props) {
	return (
		<ProgressPrimitive.Track
			className={cn(
				"bg-muted relative flex h-1.5 w-full items-center overflow-x-hidden rounded-full",
				className,
			)}
			data-slot="progress-track"
			{...props}
		/>
	);
}

/** The filled part of the track, in `primary`; centred and pulsing while indeterminate. */
function ProgressIndicator({
	className,
	...props
}: ProgressPrimitive.Indicator.Props) {
	return (
		<ProgressPrimitive.Indicator
			data-slot="progress-indicator"
			className={cn(
				"bg-primary h-full rounded-full transition-all data-indeterminate:mx-auto data-indeterminate:w-1/3 data-indeterminate:animate-pulse motion-reduce:data-indeterminate:animate-none",
				className,
			)}
			{...props}
		/>
	);
}

/** The label on the left of the row above the track: 12px regular. */
function ProgressLabel({ className, ...props }: ProgressPrimitive.Label.Props) {
	return (
		<ProgressPrimitive.Label
			className={cn("text-xs", className)}
			data-slot="progress-label"
			{...props}
		/>
	);
}

/** The formatted value on the right of the label row: 12px medium, tabular figures. */
function ProgressValue({ className, ...props }: ProgressPrimitive.Value.Props) {
	return (
		<ProgressPrimitive.Value
			className={cn(
				"text-foreground ml-auto text-xs font-medium tabular-nums",
				className,
			)}
			data-slot="progress-value"
			{...props}
		/>
	);
}

export {
	Progress,
	ProgressIndicator,
	ProgressLabel,
	ProgressTrack,
	ProgressValue,
};
