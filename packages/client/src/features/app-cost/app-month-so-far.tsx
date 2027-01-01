import {
	Card,
	CardContent,
	CardDescription,
	CardHeader,
	CardTitle,
	Muted,
} from "@semoss/ui/next";
import { formatUsd } from "../enterprise-usage/cloud-trend-chart";
import {
	type DayWindow,
	daysIn,
	daysInMonthOf,
	monthEndPace,
} from "./owned-periods";
import type { OwnedSummaryState } from "./use-owned-summary";

/**
 * The calendar month so far (UTC, closed days only), for each of the two figures, with where
 * each would end if the rest of the month cost what these days averaged. It is a pace from
 * known costs, not a forecast, and it is drawn only from enough days. Unlike the monthly
 * budget below, it needs no budget and is always counted in UTC.
 */
export function AppMonthSoFar({
	month,
	period,
	applicationId,
}: {
	month: OwnedSummaryState;
	/** The window that was asked for: the first of the UTC month up to today. */
	period: DayWindow | null;
	applicationId: string;
}) {
	if (!period) return null;
	if (month.status !== "ready" || !month.summary.synced) return null;
	const application = month.summary.applications.find(
		(item) => item.applicationId === applicationId,
	);
	if (!application) return null;
	const elapsed = daysIn(period);
	const length = daysInMonthOf(period.start);
	const figures = [
		{
			label: "Recorded Cost",
			spent: application.totals.recordedUsd,
		},
		{
			label: "Usage Estimate",
			spent: application.totals.estimatedUsd,
		},
	];
	return (
		<Card className="min-w-0" aria-label="This Month So Far">
			<CardHeader>
				<CardTitle className="text-sm">This Month So Far</CardTitle>
				<CardDescription>
					{elapsed} Completed {elapsed === 1 ? "Day" : "Days"} Of{" "}
					{length}, Counted In UTC.
				</CardDescription>
			</CardHeader>
			<CardContent className="space-y-2">
				<div className="grid gap-3 md:grid-cols-2">
					{figures.map((figure) => {
						const pace = monthEndPace(
							figure.spent,
							elapsed,
							length,
						);
						return (
							<div key={figure.label} className="min-w-0">
								<p className="text-muted-foreground text-xs">
									{figure.label}
								</p>
								<p className="text-xl font-semibold tabular-nums">
									{formatUsd(figure.spent)}
								</p>
								{pace !== null && (
									<Muted className="block text-xs">
										At This Pace, About {formatUsd(pace)} By
										The End Of The Month.
									</Muted>
								)}
							</div>
						);
					})}
				</div>
				<Muted className="block text-xs">
					A pace from known costs, not a forecast: a busy day late in
					the month, or an operation with no price, can change it.
					{application.totals.events > 0 && elapsed < 3
						? " It is shown from the third completed day."
						: ""}
				</Muted>
			</CardContent>
		</Card>
	);
}
