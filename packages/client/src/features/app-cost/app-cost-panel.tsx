import { useMemo, useState } from "react";
import {
	Alert,
	AlertDescription,
	AlertTitle,
	Badge,
	Card,
	CardContent,
	CardDescription,
	CardHeader,
	CardTitle,
	H4,
	Muted,
	Skeleton,
	Table,
	TableBody,
	TableCell,
	TableHead,
	TableHeader,
	TableRow,
	ToggleGroup,
	ToggleGroupItem,
} from "@semoss/ui/next";
import {
	CloudTrendChart,
	formatUsd,
} from "../enterprise-usage/cloud-trend-chart";
import { lastClosedDays } from "../enterprise-usage/cost-summary";
import { AppBudgetCard } from "./app-budget-card";
import { AppCsvDownload } from "./app-csv-download";
import { AppModelUsage } from "./app-model-usage";
import { AppMonthSoFar } from "./app-month-so-far";
import { AppPeriodChange } from "./app-period-change";
import {
	type DayWindow,
	monthSoFar,
	previousWindow,
	suggestedMonthly,
} from "./owned-periods";
import type { OwnedApplication, OwnedSummary } from "./owned-summary";
import { type OwnedSummaryState, useOwnedSummary } from "./use-owned-summary";

const WINDOWS = [7, 14, 28] as const;
type WindowDays = (typeof WINDOWS)[number];

interface AppCostPanelProps {
	/** The same-origin proxy path to the cost plugin, with a trailing slash. */
	apiPath: string;
	/** The application to show; the person must own it. */
	applicationId: string;
	/** The current time; fixed in tests. */
	now?: () => Date;
}

/**
 * What one application costs, for the person who owns it. Everything is summed over everyone
 * who used the app: no user and no individual operation appears. Recorded cost and usage
 * estimate are separate figures that are never added, and an amount nobody could price is
 * unavailable, never zero.
 */
export function AppCostPanel({
	apiPath,
	applicationId,
	now,
}: AppCostPanelProps) {
	const [days, setDays] = useState<WindowDays>(28);
	// the windows follow the toggle and the clock; the comparison and the month are read
	// apart from the main figures, so a failure of either leaves the main figures alone
	const time = now?.().getTime();
	const { current, before, month } = useMemo(() => {
		const moment = time === undefined ? undefined : new Date(time);
		const current = lastClosedDays(days, moment);
		return {
			current,
			before: previousWindow(current),
			month: monthSoFar(moment),
		};
	}, [days, time]);
	const state = useOwnedSummary(apiPath, current);
	const beforeState = useOwnedSummary(apiPath, before);
	const monthState = useOwnedSummary(apiPath, month);
	const suggestion = suggestionFrom(state, applicationId, days);

	return (
		<section aria-label="App Cost" className="min-w-0 space-y-3">
			<div className="flex flex-wrap items-center justify-between gap-2">
				<div>
					<H4 className="text-sm">App Cost</H4>
					<Muted className="block text-xs">
						Summed Over Everyone Who Uses This App. No Individual
						Users Or Requests Are Shown.
					</Muted>
				</div>
				<ToggleGroup
					type="single"
					variant="outline"
					size="sm"
					value={String(days)}
					aria-label="Days Shown"
					onValueChange={(value) => {
						const next = WINDOWS.find(
							(option) => String(option) === value,
						);
						if (next) setDays(next);
					}}
				>
					{WINDOWS.map((option) => (
						<ToggleGroupItem key={option} value={String(option)}>
							{option} Days
						</ToggleGroupItem>
					))}
				</ToggleGroup>
			</div>
			<AppBudgetCard
				apiPath={apiPath}
				applicationId={applicationId}
				suggestion={suggestion}
			/>
			<AppMonthSoFar
				month={monthState}
				period={month}
				applicationId={applicationId}
			/>
			<Body
				state={state}
				before={beforeState}
				period={before}
				applicationId={applicationId}
			/>
		</section>
	);
}

/** A monthly amount to start from: the known cost of the days shown, scaled to 30 days. */
function suggestionFrom(
	state: OwnedSummaryState,
	applicationId: string,
	days: number,
) {
	if (state.status !== "ready" || !state.summary.synced) return null;
	const application = state.summary.applications.find(
		(item) => item.applicationId === applicationId,
	);
	if (!application) return null;
	return {
		days,
		semoss_recorded_model_cost: suggestedMonthly(
			application.totals.recordedUsd,
			days,
		),
		usage_estimate: suggestedMonthly(application.totals.estimatedUsd, days),
	};
}

function Body({
	state,
	before,
	period,
	applicationId,
}: {
	state: OwnedSummaryState;
	before: OwnedSummaryState;
	/** The window before the one shown, which is what it is compared with. */
	period: DayWindow;
	applicationId: string;
}) {
	if (state.status === "off") return null;
	if (state.status === "loading") {
		return (
			<div className="space-y-2">
				<output>Loading App Cost...</output>
				<Skeleton className="h-44 w-full" />
			</div>
		);
	}
	if (state.status === "error") {
		return (
			<Alert variant="destructive">
				<AlertTitle>App Cost Is Unavailable</AlertTitle>
				<AlertDescription>{state.error.message}</AlertDescription>
			</Alert>
		);
	}
	const { summary } = state;
	if (!summary.synced) {
		return (
			<Alert>
				<AlertTitle>No Usage Has Been Collected Yet</AlertTitle>
				<AlertDescription>
					The cost plugin has not synced any usage, so nothing can be
					shown for this app. Ask a SEMOSS administrator to run the
					first sync.
				</AlertDescription>
			</Alert>
		);
	}
	const application = summary.applications.find(
		(item) => item.applicationId === applicationId,
	);
	if (!application) {
		return (
			<Alert>
				<AlertTitle>No Cost Is Shown For This App</AlertTitle>
				<AlertDescription>
					The cost plugin does not list this app as one you own. Cost
					is shown to an app's owners only.
				</AlertDescription>
			</Alert>
		);
	}
	return (
		<Application
			application={application}
			summary={summary}
			before={before}
			period={period}
		/>
	);
}

/** The last day shown: the plugin's window ends the day after it (the end is exclusive). */
function lastDay(end: string): string {
	const moment = new Date(`${end}T00:00:00Z`);
	moment.setUTCDate(moment.getUTCDate() - 1);
	return moment.toISOString().slice(0, 10);
}

function Application({
	application,
	summary,
	before,
	period,
}: {
	application: OwnedApplication;
	summary: OwnedSummary;
	before: OwnedSummaryState;
	period: DayWindow;
}) {
	const { totals } = application;
	const last = lastDay(summary.end);
	const recordedDays = application.days.map((day) => ({
		day: day.day,
		knownUsd: day.recordedUsd,
		unpricedLines: day.unpricedEvents,
	}));
	const estimatedDays = application.days.map((day) => ({
		day: day.day,
		knownUsd: day.estimatedUsd,
		unpricedLines: day.unpricedEvents,
	}));
	const hasRecorded = recordedDays.some((day) => day.knownUsd !== null);
	const hasEstimate = estimatedDays.some((day) => day.knownUsd !== null);
	return (
		<div className="space-y-3">
			<div className="grid min-w-0 gap-3 md:grid-cols-2">
				<Card className="min-w-0">
					<CardHeader>
						<CardTitle className="flex flex-wrap items-center gap-2 text-sm">
							Recorded Cost
						</CardTitle>
						<CardDescription>
							What SEMOSS recorded for this app's model calls.
						</CardDescription>
					</CardHeader>
					<CardContent>
						<p className="text-2xl font-semibold tabular-nums">
							{formatUsd(totals.recordedUsd)}
						</p>
						{totals.recordedUsd === null && (
							<Muted className="block text-xs">
								Nothing recorded a cost in this period.
							</Muted>
						)}
					</CardContent>
				</Card>
				<Card className="min-w-0">
					<CardHeader>
						<CardTitle className="flex flex-wrap items-center gap-2 text-sm">
							Usage Estimate
							<Badge variant="outline">Not An Invoice</Badge>
						</CardTitle>
						<CardDescription>
							Estimated from usage with the rates your
							administrator set.
						</CardDescription>
					</CardHeader>
					<CardContent>
						<p className="text-2xl font-semibold tabular-nums">
							{formatUsd(totals.estimatedUsd)}
						</p>
						{totals.estimatedUsd === null && (
							<Muted className="block text-xs">
								Nothing was estimated in this period.
							</Muted>
						)}
					</CardContent>
				</Card>
			</div>
			<Muted className="block text-xs">
				{totals.events.toLocaleString()}{" "}
				{totals.events === 1 ? "Operation" : "Operations"} From{" "}
				{summary.start} To {last}. The Two Figures Are Separate And Are
				Not Added Together.
				{totals.events > 0 &&
					" Only Completed Days Are Shown; Today's Usage Appears After The Day Ends (UTC)."}
			</Muted>
			<AppPeriodChange
				application={application}
				before={before}
				period={period}
				applicationId={application.applicationId}
			/>
			{totals.unpricedEvents > 0 && (hasRecorded || hasEstimate) && (
				<Alert>
					<AlertTitle>Some Operations Have No Price</AlertTitle>
					<AlertDescription>
						{totals.unpricedEvents.toLocaleString()}{" "}
						{totals.unpricedEvents === 1
							? "operation has"
							: "operations have"}{" "}
						no price and{" "}
						{totals.unpricedEvents === 1 ? "is" : "are"} left out of
						both figures. Ask a SEMOSS administrator to set a rate
						for the resources listed below as having no price.
					</AlertDescription>
				</Alert>
			)}
			{totals.events === 0 && (
				<Alert>
					<AlertTitle>No Usage In This Period</AlertTitle>
					<AlertDescription>
						Nobody used this app from {summary.start} to {last}, or
						the usage has not been synced yet. Only completed days
						are shown, so today's usage appears after the day ends
						(UTC).
					</AlertDescription>
				</Alert>
			)}
			{totals.events > 0 && !hasRecorded && !hasEstimate && (
				<Alert>
					<AlertTitle>Nothing Is Priced Yet</AlertTitle>
					<AlertDescription>
						This app was used, but none of its operations has a
						recorded cost or a rate, so there is nothing to draw.
						{totals.unpricedEvents > 0 &&
							" Ask a SEMOSS administrator to set a rate for the resources listed below as having no price."}
					</AlertDescription>
				</Alert>
			)}
			{hasRecorded && (
				<div className="min-w-0 space-y-1">
					<H4 className="text-sm">Recorded Cost By Day</H4>
					<CloudTrendChart
						title="Recorded Cost By Day"
						days={recordedDays}
						color={1}
						valueLabel="Recorded Cost"
						noun="operation"
					/>
				</div>
			)}
			{hasEstimate && (
				<div className="min-w-0 space-y-1">
					<H4 className="text-sm">Usage Estimate By Day</H4>
					<CloudTrendChart
						title="Usage Estimate By Day"
						days={estimatedDays}
						color={2}
						valueLabel="Usage Estimate"
						noun="operation"
					/>
				</div>
			)}
			{application.resources.length > 0 && (
				<div className="min-w-0 space-y-1">
					<H4 className="text-sm">Resources</H4>
					{/* Six columns do not fit the settings pane beside the file tree and the
					    assistant, so the table scrolls sideways instead of cutting off the last one. */}
					<Table
						wrapperClassName="overflow-x-auto"
						className="min-w-[40rem] text-xs [&_td]:py-1 [&_th]:h-8"
					>
						<TableHeader>
							<TableRow>
								<TableHead scope="col">Resource</TableHead>
								<TableHead scope="col">Kind</TableHead>
								<TableHead scope="col" className="text-right">
									Operations
								</TableHead>
								<TableHead scope="col" className="text-right">
									Recorded Cost
								</TableHead>
								<TableHead scope="col" className="text-right">
									Usage Estimate
								</TableHead>
								<TableHead scope="col" className="text-right">
									Without A Price
								</TableHead>
							</TableRow>
						</TableHeader>
						<TableBody>
							{application.resources.map((resource) => (
								<TableRow
									key={`${resource.kind}:${resource.resourceId ?? ""}`}
								>
									<TableCell>{resource.label}</TableCell>
									<TableCell>{resource.kind}</TableCell>
									<TableCell className="text-right tabular-nums">
										{resource.events.toLocaleString()}
									</TableCell>
									<TableCell className="text-right tabular-nums">
										{formatUsd(resource.recordedUsd)}
									</TableCell>
									<TableCell className="text-right tabular-nums">
										{formatUsd(resource.estimatedUsd)}
									</TableCell>
									<TableCell className="text-right tabular-nums">
										{resource.unpricedEvents.toLocaleString()}
									</TableCell>
								</TableRow>
							))}
						</TableBody>
					</Table>
				</div>
			)}
			<AppModelUsage application={application} />
			{application.resourcesTruncated && (
				<Muted className="block text-xs">
					This app used more resources than the plugin lists
					individually; the totals above still cover all of them.
				</Muted>
			)}
			{totals.events > 0 && (
				<AppCsvDownload application={application} summary={summary} />
			)}
			<ul className="text-muted-foreground list-disc space-y-1 pl-4 text-xs">
				{summary.notes.map((note) => (
					<li key={note}>{note}</li>
				))}
			</ul>
		</div>
	);
}
