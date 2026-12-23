import type { ComponentProps } from "react";
import { cn } from "@semoss/ui/utils";

/** Props for {@link DependencyMapStepNumber}. */
export interface DependencyMapStepNumberProps extends ComponentProps<"span"> {
	/** The step's number in the exploration's trail, counting from 1 */
	step: number;
	/** Whether it is the last step taken, which is filled in the primary colour */
	isLast: boolean;
}

/**
 * The round number of an exploration's step, the one look the trail's steps
 * and the cards they revealed share, so a card can be matched to the step
 * that brought it. The last step's number is filled in the primary colour and
 * the earlier ones are outlined. It is small by default, for the trail; a card
 * sizes and places it with `className`. Where it sits in a control that names
 * the step, it is hidden from assistive technology.
 */
export const DependencyMapStepNumber = ({
	step,
	isLast,
	className,
	...props
}: DependencyMapStepNumberProps) => (
	<span
		className={cn(
			"inline-flex h-4 min-w-4 shrink-0 items-center justify-center rounded-full border px-1 text-xs leading-none font-medium tabular-nums",
			isLast
				? "border-primary bg-primary text-primary-foreground"
				: "bg-background text-muted-foreground",
			className,
		)}
		{...props}
	>
		{step.toLocaleString()}
	</span>
);
