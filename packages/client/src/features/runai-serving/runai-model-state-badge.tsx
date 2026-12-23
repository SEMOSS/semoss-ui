import {
	CircleAlert,
	CircleCheck,
	CircleQuestionMark,
	CircleStop,
	CircleX,
	Hourglass,
	LoaderCircle,
	Moon,
} from "lucide-react";
import type { ReactElement } from "react";
import { Badge } from "@semoss/ui/badge";
import { cn } from "@semoss/ui/utils";
import { runaiStateLabel } from "./runai-serving-labels";

/** Props for {@link RunaiModelStateBadge}. */
export interface RunaiModelStateBadgeProps {
	state: string;
}

const ICON = "size-3.5";
const SPIN = "motion-safe:animate-spin";

/** The Run:ai model state badge. */
export function RunaiModelStateBadge({
	state,
}: RunaiModelStateBadgeProps): ReactElement {
	return (
		<Badge variant="outline" className="gap-1">
			{state === "READY" ? (
				<CircleCheck className={cn(ICON, "text-success")} aria-hidden />
			) : state === "SCALED_TO_ZERO" ? (
				<Moon
					className={cn(ICON, "text-muted-foreground")}
					aria-hidden
				/>
			) : state === "STARTING" ? (
				<LoaderCircle
					className={cn(ICON, "text-ring", SPIN)}
					aria-hidden
				/>
			) : state === "WAITING_FOR_GPU" ? (
				<Hourglass className={cn(ICON, "text-warning")} aria-hidden />
			) : state === "DEGRADED" ? (
				<CircleAlert className={cn(ICON, "text-warning")} aria-hidden />
			) : state === "FAILED" ? (
				<CircleX className={cn(ICON, "text-destructive")} aria-hidden />
			) : state === "STOPPING" ? (
				<LoaderCircle
					className={cn(ICON, "text-muted-foreground", SPIN)}
					aria-hidden
				/>
			) : state === "STOPPED" ? (
				<CircleStop
					className={cn(ICON, "text-muted-foreground")}
					aria-hidden
				/>
			) : (
				<CircleQuestionMark
					className={cn(ICON, "text-muted-foreground")}
					aria-hidden
				/>
			)}
			{runaiStateLabel(state)}
		</Badge>
	);
}
