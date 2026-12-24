import { useEffect, useState } from "react";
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
import { CloudTrendChart, formatUsd } from "./cloud-trend-chart";
import {
	type CloudSummary,
	type CloudSummaryError,
	lastClosedDays,
	loadCloudSummary,
} from "./cost-summary";

const WINDOWS = [7, 14, 28] as const;
type WindowDays = (typeof WINDOWS)[number];

type State =
	| { status: "loading" }
	| { status: "error"; error: CloudSummaryError | Error }
	| { status: "ready"; summary: CloudSummary };

interface CloudSummaryPanelProps {
	/** The same-origin proxy path to the cost plugin, with a trailing slash. */
	apiPath: string;
	/** The current time; fixed in tests. */
	now?: () => Date;
}

/**
 * Cloud usage estimates for the last closed days, one card per cloud. Each cloud is its own
 * figure on its own basis: nothing is added across clouds, and a day with nothing priced is
 * unavailable, never zero.
 */
export function CloudSummaryPanel({ apiPath, now }: CloudSummaryPanelProps) {
	const [days, setDays] = useState<WindowDays>(28);
	const [state, setState] = useState<State>({ status: "loading" });

	useEffect(() => {
		const controller = new AbortController();
		setState({ status: "loading" });
		loadCloudSummary(
			apiPath,
			lastClosedDays(days, now?.()),
			controller.signal,
		)
			.then((summary) => {
				if (!controller.signal.aborted)
					setState({ status: "ready", summary });
			})
			.catch((error: unknown) => {
				if (controller.signal.aborted) return;
				setState({
					status: "error",
					error:
						error instanceof Error
							? error
							: new Error("Unable to read cloud cost."),
				});
			});
		return () => controller.abort();
	}, [apiPath, days, now]);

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
			<Body state={state} />
		</section>
	);
}

function Body({ state }: { state: State }) {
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
					<Card key={cloud.id} className="min-w-0">
						<CardHeader>
							<CardTitle className="flex flex-wrap items-center gap-2 text-sm">
								{cloud.label}
								<Badge variant="outline">
									Estimate, Not An Invoice
								</Badge>
							</CardTitle>
							<CardDescription>{cloud.basis}</CardDescription>
						</CardHeader>
						<CardContent className="space-y-3">
							{cloud.daysWithEstimates === 0 ? (
								<Alert>
									<AlertTitle>Nothing Synced Yet</AlertTitle>
									<AlertDescription>
										No {cloud.label} estimates are stored
										for {summary.start} to {summary.end}.
										Sync them from the plugin's Integrations
										page.
									</AlertDescription>
								</Alert>
							) : (
								<CloudTrendChart
									title={`${cloud.label} Daily Estimate`}
									days={cloud.days}
									color={
										((index % 5) + 1) as 1 | 2 | 3 | 4 | 5
									}
								/>
							)}
							{cloud.services.length > 0 && (
								<Table
									wrapperClassName="overflow-visible"
									className="text-xs [&_td]:py-1 [&_th]:h-8"
								>
									<TableHeader>
										<TableRow>
											<TableHead scope="col">
												Service
											</TableHead>
											<TableHead
												scope="col"
												className="text-right"
											>
												Estimate
											</TableHead>
											<TableHead
												scope="col"
												className="text-right"
											>
												Lines Without A Price
											</TableHead>
										</TableRow>
									</TableHeader>
									<TableBody>
										{cloud.services.map((service) => (
											<TableRow key={service.service}>
												<TableCell>
													{service.service}
												</TableCell>
												<TableCell className="text-right tabular-nums">
													{formatUsd(
														service.knownUsd,
													)}
												</TableCell>
												<TableCell className="text-right tabular-nums">
													{service.unpricedLines}
												</TableCell>
											</TableRow>
										))}
									</TableBody>
								</Table>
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
