import { Check } from "lucide-react";
import * as React from "react";
import { statusTint } from "@/lib/recipes";
import { cn } from "@/lib/utils";

interface StepperContextValue {
	activeStep: number;
	orientation?: "horizontal" | "vertical";
}

const StepperContext = React.createContext<StepperContextValue>({
	activeStep: 0,
	orientation: "horizontal",
});

/** Props for `Stepper`: the active step index and the layout direction. */
interface StepperProps extends React.HTMLAttributes<HTMLDivElement> {
	activeStep?: number;
	orientation?: "horizontal" | "vertical";
	children: React.ReactNode;
}

/** The position `Stepper` gives each of its children; a step outside a `Stepper` is 0. */
const StepIndexContext = React.createContext(0);

/**
 * A row (or column) of steps for a multi-step flow, 10px apart across; steps read its context.
 * Each direct child is numbered by its position, so wrap a step in a component only if that
 * component renders the `StepperStep` as its root.
 */
function Stepper({
	activeStep = 0,
	orientation = "horizontal",
	className,
	children,
	...props
}: StepperProps) {
	return (
		<StepperContext.Provider value={{ activeStep, orientation }}>
			<div
				data-slot="stepper"
				data-orientation={orientation}
				className={cn(
					"flex",
					orientation === "horizontal"
						? "flex-row items-center gap-2.5"
						: "flex-col",
					className,
				)}
				{...props}
			>
				{React.Children.toArray(children).map((child, position) => (
					<StepIndexContext.Provider
						// toArray already gives every element child a stable key
						key={React.isValidElement(child) ? child.key : position}
						value={position}
					>
						{child}
					</StepIndexContext.Provider>
				))}
			</div>
		</StepperContext.Provider>
	);
}

interface StepContextValue {
	index: number;
	isActive: boolean;
	isCompleted: boolean;
}

const StepContext = React.createContext<StepContextValue>({
	index: 0,
	isActive: false,
	isCompleted: false,
});

/** Props for `StepperStep`: explicit `active` and `completed` override the index check. */
interface StepProps extends React.HTMLAttributes<HTMLDivElement> {
	children?: React.ReactNode;
	active?: boolean;
	completed?: boolean;
}

/**
 * One step. Every step but the last draws its connector after itself, a 1px `border` line (32px
 * across, or down from under the indicator to the next step), so hosts do not place separators
 * by hand.
 */
function StepperStep({
	children,
	active,
	completed,
	className,
	...props
}: StepProps) {
	const { activeStep, orientation } = React.useContext(StepperContext);
	const index = React.useContext(StepIndexContext);

	const isActive = active ?? index === activeStep;
	const isCompleted = completed ?? index < activeStep;

	return (
		<StepContext.Provider value={{ index, isActive, isCompleted }}>
			<div
				data-slot="step"
				data-active={isActive || undefined}
				data-completed={isCompleted || undefined}
				className={cn(
					"flex",
					orientation === "horizontal"
						? "not-last:after:bg-border flex-row items-center gap-2.5 not-last:after:block not-last:after:h-px not-last:after:w-8"
						: "not-last:after:bg-border relative flex-col not-last:pb-7 not-last:after:absolute not-last:after:start-4 not-last:after:top-9 not-last:after:bottom-1 not-last:after:w-px",
					className,
				)}
				{...props}
			>
				{children}
			</div>
		</StepContext.Provider>
	);
}

/** Props for `StepperStepLabel`: the label, an optional hint, and an error flag. */
interface StepLabelProps extends React.HTMLAttributes<HTMLDivElement> {
	children?: React.ReactNode;
	optional?: React.ReactNode;
	error?: boolean;
}

/**
 * The step's indicator and label, with `optional` as a 12px muted line under it. Indicators are
 * the board's 32px circles: done the `success` status tint (10%, 15% in dark) with a check,
 * current `primary`, upcoming `muted`, error the `destructive` status tint with "!". An upcoming
 * step's label is muted; an error step's line turns destructive. Across, the label and line stay
 * on one line.
 */
function StepperStepLabel({
	children,
	optional,
	error,
	className,
	...props
}: StepLabelProps) {
	const { isActive, isCompleted, index } = React.useContext(StepContext);
	const { orientation } = React.useContext(StepperContext);

	return (
		<div
			data-slot="step-label"
			className={cn(
				"flex flex-row",
				orientation === "horizontal"
					? "items-center gap-2"
					: "items-start gap-2.5",
				className,
			)}
			{...props}
		>
			<div
				data-slot="step-indicator"
				className={cn(
					"flex size-8 shrink-0 items-center justify-center rounded-full text-sm font-medium transition-colors",
					error
						? statusTint.destructive
						: isCompleted
							? statusTint.success
							: isActive
								? "bg-primary text-primary-foreground"
								: "bg-muted text-muted-foreground",
				)}
			>
				{error ? (
					<span aria-hidden="true">!</span>
				) : isCompleted ? (
					<Check className="size-3.5" />
				) : (
					<span>{index + 1}</span>
				)}
			</div>
			<div
				className={cn(
					"flex flex-col",
					orientation === "vertical" ? "pt-1.5" : "whitespace-nowrap",
				)}
			>
				<span
					className={cn(
						"text-sm font-medium transition-colors",
						!isActive &&
							!isCompleted &&
							!error &&
							"text-muted-foreground",
					)}
				>
					{children}
				</span>
				{optional && (
					<span
						className={cn(
							"text-xs",
							error
								? "text-destructive"
								: "text-muted-foreground",
						)}
					>
						{optional}
					</span>
				)}
			</div>
		</div>
	);
}

/** Props for `StepperStepContent`. */
interface StepContentProps extends React.HTMLAttributes<HTMLDivElement> {
	children?: React.ReactNode;
}

/** The active step's body, lined up under the label; renders nothing while its step is inactive. */
function StepperStepContent({
	children,
	className,
	...props
}: StepContentProps) {
	const { isActive } = React.useContext(StepContext);
	const { orientation } = React.useContext(StepperContext);

	if (!isActive) {
		return null;
	}

	return (
		<div
			data-slot="step-content"
			className={cn(
				"transition-all",
				orientation === "vertical" && "ps-10.5 pt-2",
				className,
			)}
			{...props}
		>
			{children}
		</div>
	);
}

export type { StepContentProps, StepLabelProps, StepProps, StepperProps };
export { Stepper, StepperStep, StepperStepContent, StepperStepLabel };
