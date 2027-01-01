import {
	Muted,
	Table,
	TableBody,
	TableCell,
	TableHead,
	TableHeader,
	TableRow,
} from "@semoss/ui/next";
import { formatUsd } from "../enterprise-usage/cloud-trend-chart";
import {
	type Change,
	changeBetween,
	type DayWindow,
	daysIn,
} from "./owned-periods";
import type { OwnedApplication } from "./owned-summary";
import type { OwnedSummaryState } from "./use-owned-summary";

function describe(change: Change, format: (amount: number) => string): string {
	switch (change.kind) {
		case "unavailable":
			return "Not Comparable: An Amount Is Unavailable";
		case "same":
			return "No Change";
		case "new":
			return `Up ${format(change.deltaUsd)} (Nothing Before)`;
		case "up":
			return `Up ${format(change.deltaUsd)} (${change.percent.toFixed(1)}%)`;
		case "down":
			return `Down ${format(-change.deltaUsd)} (${change.percent.toFixed(1)}%)`;
	}
}

/** The last day of a window: its end is exclusive. */
function lastDay(end: string): string {
	const moment = new Date(`${end}T00:00:00Z`);
	moment.setUTCDate(moment.getUTCDate() - 1);
	return moment.toISOString().slice(0, 10);
}

/**
 * This period against the period of the same length right before it. Both amounts must be
 * known to compare them, and a period with no usage is not compared at all: before the plugin
 * started syncing, "no usage" and "not collected yet" look the same.
 */
export function AppPeriodChange({
	application,
	before,
	period,
	applicationId,
}: {
	application: OwnedApplication;
	before: OwnedSummaryState;
	/** The window that was asked for, which is the one named on the page. */
	period: DayWindow;
	applicationId: string;
}) {
	if (before.status === "off" || before.status === "loading") return null;
	if (before.status === "error") {
		return (
			<Muted className="block text-xs">
				The period before could not be read, so nothing is compared:{" "}
				{before.error.message}
			</Muted>
		);
	}
	const earlier = before.summary.applications.find(
		(item) => item.applicationId === applicationId,
	);
	const days = daysIn(period);
	const title = `Compared With The Previous ${days} Days (${period.start} To ${lastDay(period.end)})`;
	if (!before.summary.synced || !earlier || earlier.totals.events === 0) {
		if (application.totals.events === 0) return null;
		return (
			<Muted className="block text-xs">
				{title}: nothing was recorded in that period, or it was not
				collected yet, so there is nothing to compare with.
			</Muted>
		);
	}
	const rows = [
		{
			label: "Recorded Cost",
			now: application.totals.recordedUsd,
			was: earlier.totals.recordedUsd,
			format: formatUsd,
		},
		{
			label: "Usage Estimate",
			now: application.totals.estimatedUsd,
			was: earlier.totals.estimatedUsd,
			format: formatUsd,
		},
		{
			label: "Operations",
			now: application.totals.events,
			was: earlier.totals.events,
			format: (amount: number) => Math.round(amount).toLocaleString(),
		},
	];
	return (
		<div className="min-w-0 space-y-1">
			<p className="text-sm font-medium">{title}</p>
			<Table
				wrapperClassName="overflow-visible"
				className="text-xs [&_td]:py-1 [&_th]:h-8"
			>
				<TableHeader>
					<TableRow>
						<TableHead scope="col">Measure</TableHead>
						<TableHead scope="col" className="text-right">
							This Period
						</TableHead>
						<TableHead scope="col" className="text-right">
							Period Before
						</TableHead>
						<TableHead scope="col">Change</TableHead>
					</TableRow>
				</TableHeader>
				<TableBody>
					{rows.map((row) => (
						<TableRow key={row.label}>
							<TableCell>{row.label}</TableCell>
							<TableCell className="text-right tabular-nums">
								{row.now === null
									? "Unavailable"
									: row.format(row.now)}
							</TableCell>
							<TableCell className="text-right tabular-nums">
								{row.was === null
									? "Unavailable"
									: row.format(row.was)}
							</TableCell>
							<TableCell>
								{describe(
									changeBetween(row.now, row.was),
									row.format,
								)}
							</TableCell>
						</TableRow>
					))}
				</TableBody>
			</Table>
			<Muted className="block text-xs">
				Known Amounts Only. An Operation With No Price Is In Neither
				Period's Cost.
			</Muted>
		</div>
	);
}
