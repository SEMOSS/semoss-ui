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
		<CardHeader className="gap-3 border-b py-6">
			<div className="flex flex-wrap items-start justify-between gap-3">
				<div className="flex min-w-0 items-center gap-3">
					{Icon ? (
						// a 44px tile in a chart tint
						<span className="bg-chart-5/15 text-chart-5 grid size-11 shrink-0 place-items-center rounded-xl">
							<Icon className="size-5" aria-hidden="true" />
						</span>
					) : (
						<div className="size-11 shrink-0">{avatar}</div>
					)}
					<CardTitle>
						<H2 className="text-lg font-medium">{title}</H2>
					</CardTitle>
				</div>
				<div className="flex flex-wrap items-center gap-x-3 gap-y-1">
					<Badge variant={routine.enabled ? "success" : "secondary"}>
						{routine.enabled && <Check aria-hidden="true" />}
						{status}
					</Badge>
					{saveStatus}
				</div>
			</div>
			<CardDescription className="text-muted-foreground">
				{description}
			</CardDescription>
		</CardHeader>
	);
}
