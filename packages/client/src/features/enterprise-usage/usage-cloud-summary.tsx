import { useMemo, useState } from "react";
import {
	Alert,
	AlertDescription,
	AlertTitle,
	Badge,
	Button,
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
	type DayWindow,
	daysIn,
	describeChange,
} from "../app-cost/owned-periods";
import { compareCloud, latestEstimateDay } from "./cloud-compare";
import { cloudCsvName, cloudDailyCsv, cloudServicesCsv } from "./cloud-csv";
import { PERIODS, type PeriodId, periodWindows } from "./cloud-periods";
import { CloudTrendChart, formatUsd } from "./cloud-trend-chart";
import type { CloudSeries } from "./cost-summary";
import { saveCsv } from "./save-csv";
import { type CloudSummaryState, useCloudSummary } from "./use-cloud-summary";

interface CloudSummaryPanelProps {
	/** The same-origin proxy path to the cost plugin, with a trailing slash. */
	apiPath: string;
	/** The current time; fixed in tests. */
	now?: () => Date;
}

/** The last day of a window: its end is exclusive. */
function lastDay(end: string): string {
	const moment = new Date(`${end}T00:00:00Z`);
	moment.setUTCDate(moment.getUTCDate() - 1);
	return moment.toISOString().slice(0, 10);
}

/**
 * Cloud usage estimates for a period, one card per cloud, each against the period before.
 * Each cloud is its own figure on its own basis: nothing is added across clouds, and a day
 * with nothing priced is unavailable, never zero. The earlier period is a separate read, so
 * if it fails the cards still show.
 */
export function CloudSummaryPanel({ apiPath, now }: CloudSummaryPanelProps) {
	const [period, setPeriod] = useState<PeriodId>("28");
	const time = now?.().getTime();
	const moment = useMemo(
		() => (time === undefined ? new Date() : new Date(time)),
		[time],
	);
	const windows = useMemo(
		() => periodWindows(period, moment),
		[period, moment],
	);
	const state = useCloudSummary(apiPath, windows?.current ?? null);
	const before = useCloudSummary(apiPath, windows?.previous ?? null);
	// "This Month" has no closed day on the 1st
	const monthOpen = periodWindows("month", moment) !== null;

	return (
		<section
			aria-label="Cloud Usage Estimates"
			className="min-w-0 space-y-3"
		>
			<div className="flex flex-wrap items-center justify-between gap-2">
				<div>
					<H4 className="text-sm">Cloud Usage Estimates</H4>
					<Muted className="block text-xs">
						List-Price Estimates From Usage, Not Invoices. Each
						Cloud Is Its Own Figure.
					</Muted>
				</div>
				<ToggleGroup
					type="single"
					variant="outline"
					size="sm"
					value={period}
					aria-label="Period Shown"
					onValueChange={(value) => {
						const next = PERIODS.find(
							(option) => option.id === value,
						);
						if (next) setPeriod(next.id);
					}}
				>
					{PERIODS.map((option) => (
						<ToggleGroupItem
							key={option.id}
							value={option.id}
							disabled={option.id === "month" && !monthOpen}
						>
							{option.label}
						</ToggleGroupItem>
					))}
				</ToggleGroup>
			</div>
			<Body
				state={state}
				before={before}
				current={windows?.current ?? null}
				previous={windows?.previous ?? null}
			/>
		</section>
	);
}

function Body({
	state,
	before,
	current,
	previous,
}: {
	state: CloudSummaryState;
	before: CloudSummaryState;
	current: DayWindow | null;
	previous: DayWindow | null;
}) {
	if (state.status === "off" || !current || !previous) return null;
	if (state.status === "loading") {
		return (
			<div className="space-y-2">
				<output>Loading Cloud Cost...</output>
				<Skeleton className="h-44 w-full" />
			</div>
		);
	}
	if (state.status === "error") {
		return (
			<Alert variant="destructive">
				<AlertTitle>Cloud Cost Is Unavailable</AlertTitle>
				<AlertDescription>{state.error.message}</AlertDescription>
			</Alert>
		);
	}
	const { summary } = state;
	if (summary.clouds.length === 0) {
		return (
			<Alert>
				<AlertTitle>No Cloud Is Turned On</AlertTitle>
				<AlertDescription>
					The cost plugin has no cloud estimates enabled. Turn one on
					in the plugin's settings, then sync it from the plugin's
					Integrations page.
				</AlertDescription>
			</Alert>
		);
	}
	return (
		<div className="space-y-3">
			<div className="grid min-w-0 gap-3 xl:grid-cols-2">
				{summary.clouds.map((cloud, index) => (
					<CloudCard
						key={cloud.id}
						cloud={cloud}
						index={index}
						summary={summary}
						before={before}
						current={current}
						previous={previous}
					/>
				))}
			</div>
			<ul className="text-muted-foreground list-disc space-y-1 pl-4 text-xs">
				{summary.notes.map((note) => (
					<li key={note}>{note}</li>
				))}
			</ul>
		</div>
	);
}

function CloudCard({
	cloud,
	index,
	summary,
	before,
	current,
	previous,
}: {
	cloud: CloudSeries;
	index: number;
	summary: { start: string; end: string };
	before: CloudSummaryState;
	current: DayWindow;
	previous: DayWindow;
}) {
	const latest = latestEstimateDay(cloud);
	const period = { start: current.start, lastDay: lastDay(current.end) };
	return (
		<Card className="min-w-0">
			<CardHeader>
				<CardTitle className="flex flex-wrap items-center gap-2 text-sm">
					{cloud.label}
					<Badge variant="outline">Estimate, Not An Invoice</Badge>
				</CardTitle>
				<CardDescription>{cloud.basis}</CardDescription>
			</CardHeader>
			<CardContent className="space-y-3">
				{cloud.daysWithEstimates === 0 ? (
					<Alert>
						<AlertTitle>Nothing Synced Yet</AlertTitle>
						<AlertDescription>
							No {cloud.label} estimates are stored for{" "}
							{summary.start} to {summary.end}. Sync them from the
							plugin's Integrations page.
						</AlertDescription>
					</Alert>
				) : (
					<>
						<CloudTrendChart
							title={`${cloud.label} Daily Estimate`}
							days={cloud.days}
							color={((index % 5) + 1) as 1 | 2 | 3 | 4 | 5}
						/>
						<Muted className="block text-xs">
							Estimates for {cloud.daysWithEstimates} of{" "}
							{daysIn(current)} days
							{latest ? `; the latest day is ${latest}` : ""}. A
							day with nothing synced is missing, not zero.
						</Muted>
					</>
				)}
				<Comparison
					cloud={cloud}
					before={before}
					current={current}
					previous={previous}
				/>
				{cloud.services.length > 0 && (
					<Table
						wrapperClassName="overflow-visible"
						className="text-xs [&_td]:py-1 [&_th]:h-8"
					>
						<TableHeader>
							<TableRow>
								<TableHead scope="col">Service</TableHead>
								<TableHead scope="col" className="text-right">
									Estimate
								</TableHead>
								<TableHead scope="col" className="text-right">
									Lines Without A Price
								</TableHead>
							</TableRow>
						</TableHeader>
						<TableBody>
							{cloud.services.map((service) => (
								<TableRow key={service.service}>
									<TableCell>{service.service}</TableCell>
									<TableCell className="text-right tabular-nums">
										{formatUsd(service.knownUsd)}
									</TableCell>
									<TableCell className="text-right tabular-nums">
										{service.unpricedLines}
									</TableCell>
								</TableRow>
							))}
						</TableBody>
					</Table>
				)}
				{cloud.daysWithEstimates > 0 && (
					<div className="flex flex-wrap items-center gap-2">
						<Button
							size="sm"
							variant="outline"
							onClick={() =>
								saveCsv(
									cloudCsvName("daily", cloud, period),
									cloudDailyCsv(cloud),
								)
							}
						>
							Download Daily Estimate (CSV)
						</Button>
						<Button
							size="sm"
							variant="outline"
							disabled={cloud.services.length === 0}
							onClick={() =>
								saveCsv(
									cloudCsvName("services", cloud, period),
									cloudServicesCsv(cloud, period),
								)
							}
						>
							Download Services (CSV)
						</Button>
					</div>
				)}
				{cloud.notes.length > 0 && (
					<ul className="text-muted-foreground list-disc space-y-1 pl-4 text-xs">
						{cloud.notes.map((note) => (
							<li key={note}>{note}</li>
						))}
					</ul>
				)}
			</CardContent>
		</Card>
	);
}

/** This cloud's estimate against the period before, and the services that moved the most. */
function Comparison({
	cloud,
	before,
	current,
	previous,
}: {
	cloud: CloudSeries;
	before: CloudSummaryState;
	current: DayWindow;
	previous: DayWindow;
}) {
	if (cloud.daysWithEstimates === 0) return null;
	if (before.status === "off" || before.status === "loading") return null;
	if (before.status === "error") {
		return (
			<Muted className="block text-xs">
				The period before could not be read, so nothing is compared:{" "}
				{before.error.message}
			</Muted>
		);
	}
	const comparison = compareCloud(
		cloud,
		daysIn(current),
		before.summary.clouds.find((item) => item.id === cloud.id),
		daysIn(previous),
	);
	if (comparison.kind === "none") return null;
	const title = `Compared With ${previous.start} To ${lastDay(previous.end)}`;
	if (comparison.kind === "withheld") {
		return (
			<Muted className="block text-xs">
				{title}: {comparison.reason}
			</Muted>
		);
	}
	return (
		<div className="min-w-0 space-y-1">
			<p className="text-sm font-medium">{title}</p>
			<p className="text-sm">
				{formatUsd(comparison.currentUsd)} now,{" "}
				{formatUsd(comparison.beforeUsd)} before:{" "}
				{describeChange(comparison.change, formatUsd)}.
			</p>
			{comparison.caveats.map((caveat) => (
				<Muted key={caveat} className="block text-xs">
					{caveat}
				</Muted>
			))}
			{comparison.movers.length > 0 && (
				<Table
					wrapperClassName="overflow-visible"
					className="text-xs [&_td]:py-1 [&_th]:h-8"
				>
					<TableHeader>
						<TableRow>
							<TableHead scope="col">Biggest Changes</TableHead>
							<TableHead scope="col" className="text-right">
								Now
							</TableHead>
							<TableHead scope="col" className="text-right">
								Before
							</TableHead>
							<TableHead scope="col">Change</TableHead>
						</TableRow>
					</TableHeader>
					<TableBody>
						{comparison.movers.map((mover) => (
							<TableRow key={mover.service}>
								<TableCell>{mover.service}</TableCell>
								<TableCell className="text-right tabular-nums">
									{formatUsd(mover.currentUsd)}
								</TableCell>
								<TableCell className="text-right tabular-nums">
									{formatUsd(mover.beforeUsd)}
								</TableCell>
								<TableCell>
									{describeChange(mover.change, formatUsd)}
								</TableCell>
							</TableRow>
						))}
					</TableBody>
				</Table>
			)}
		</div>
	);
}
