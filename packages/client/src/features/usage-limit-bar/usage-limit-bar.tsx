import { Gauge } from "lucide-react";
import type { ReactNode } from "react";
import { Alert, AlertDescription } from "@semoss/ui/alert";
import { Button } from "@semoss/ui/button";
import { surfaceVariants } from "@semoss/ui/surface";
import { cn } from "@semoss/ui/utils";
import { InfoPopover } from "@/components/shared/info-popover";

/** Where the values move beside the title: a single one fits on a narrower bar */
const ROW_CLASSES = {
	single: { bar: "@2xl:flex-row", content: "@2xl:ps-0" },
	many: { bar: "@5xl:flex-row", content: "@5xl:ps-0" },
} as const;

/** Props for {@link UsageLimitBar}. */
export interface UsageLimitBarProps {
	/** What the bar is for, such as "Model Usage Limits" */
	title: string;
	/** What the limits are, behind the info button beside the title */
	info: ReactNode;
	/** Why the viewer cannot change the limits, as a sentence, or null when they can */
	readOnlyNote: string | null;
	/** Why the limits could not be read, as a sentence, in place of the values, or null */
	error: string | null;
	/** Called to read the limits again after an error */
	onRetry: () => void;
	/** Whether the bar has one value, which fits beside the title on a narrower bar */
	hasOneValue?: boolean;
	/** What else the bar offers at its end, such as How Usage Limits Work */
	action?: ReactNode;
	/** The limits and their values */
	children: ReactNode;
}

/**
 * Usage limits as one slim row at the top of a page: the title, with what the
 * limits are behind its info button, then their values. A model's total and
 * public use limit and a team's total show the same way through it. The row
 * folds to the width of the bar, not of the screen, since it also shows in side
 * panels.
 */
export const UsageLimitBar = ({
	title,
	info,
	readOnlyNote,
	error,
	onRetry,
	hasOneValue = false,
	action,
	children,
}: UsageLimitBarProps) => {
	const rowClasses = ROW_CLASSES[hasOneValue ? "single" : "many"];
	return (
		<div
			className={cn(
				// the same frosted card surface as the page's other cards
				surfaceVariants({ material: "card" }),
				"@container w-full rounded-3xl px-4 py-3",
			)}
		>
			<div
				className={cn("flex flex-col gap-x-8 gap-y-2", rowClasses.bar)}
			>
				<div className="flex shrink-0 items-start gap-3">
					<Gauge
						className="text-muted-foreground mt-1.5 size-4 shrink-0"
						aria-hidden
					/>
					<div className="flex flex-col">
						<div className="flex items-center gap-1">
							<span className="text-sm font-medium">{title}</span>
							<InfoPopover subject={title}>{info}</InfoPopover>
						</div>
						{readOnlyNote ? (
							<span className="text-muted-foreground text-xs">
								{readOnlyNote}
							</span>
						) : null}
					</div>
				</div>
				{error !== null ? (
					<Alert variant="destructive" className="min-w-0 flex-1">
						<AlertDescription className="flex flex-wrap items-center gap-2">
							{error}
							<Button
								type="button"
								variant="outline"
								size="sm"
								onClick={onRetry}
							>
								Try Again
							</Button>
						</AlertDescription>
					</Alert>
				) : (
					// under the title, not its icon, until it moves beside it
					<div
						className={cn(
							"min-w-0 flex-1 ps-7",
							rowClasses.content,
						)}
					>
						{children}
					</div>
				)}
				{action ? (
					<div className={cn("shrink-0 ps-7", rowClasses.content)}>
						{action}
					</div>
				) : null}
			</div>
		</div>
	);
};
