import { Check, type LucideIcon } from "lucide-react";
import type { ReactNode } from "react";
import { Badge } from "@semoss/ui/badge";
import { CardDescription, CardHeader, CardTitle } from "@semoss/ui/card";
import { H2 } from "@semoss/ui/typography";
import type { RoutineStatus } from "./routine-schema";

type RoutineCardHeaderProps = {
	/** The routine's name, rendered as the card's level-2 heading. */
	title: string;
	/** One sentence on what the routine produces. */
	description: string;
	/** Persisted state that decides the Scheduled, Paused, or Not enabled badge. */
	routine: Pick<RoutineStatus, "enabled" | "configured">;
	/** A stable save indicator supplied by the routine form. */
	saveStatus?: ReactNode;
	/** The badge of an enabled routine; a routine that runs on mail is "On", not "Scheduled". */
	enabledLabel?: string;
} & (
	| {
			/** Decorative icon shown before the title. */
			icon: LucideIcon;
			avatar?: never;
	  }
	| {
			/** A 40px avatar shown before the title, in place of the icon. */
			avatar: ReactNode;
			icon?: never;
	  }
);

/** A routine card's title, saved-state badge, and summary. */
export function RoutineCardHeader({
	icon: Icon,
	avatar,
	title,
	description,
	routine,
	saveStatus,
	enabledLabel = "Scheduled",
}: RoutineCardHeaderProps) {
	const status = routine.enabled
		? enabledLabel
		: routine.configured
			? "Paused"
			: "Not enabled";
	return (
		// the board's header: the 40px agent, its name with the status badge, the summary under them, the save state at the end
		<CardHeader className="flex items-start gap-3 border-b pt-4">
			{Icon ? (
				// a 40px disc in a chart tint
				<span className="bg-chart-5/15 text-chart-5 grid size-10 shrink-0 place-items-center rounded-full">
					<Icon className="size-5" aria-hidden="true" />
				</span>
			) : (
				<div className="size-10 shrink-0">{avatar}</div>
			)}
			<div className="flex min-w-0 flex-1 flex-col gap-0.5">
				<div className="flex flex-wrap items-center gap-x-2 gap-y-1">
					<CardTitle>
						<H2 className="text-lg font-medium">{title}</H2>
					</CardTitle>
					<Badge variant={routine.enabled ? "success" : "secondary"}>
						{routine.enabled && <Check aria-hidden="true" />}
						{status}
					</Badge>
				</div>
				<CardDescription>{description}</CardDescription>
			</div>
			{saveStatus}
		</CardHeader>
	);
}
