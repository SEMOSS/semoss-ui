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
	Muted,
	Skeleton,
} from "@semoss/ui/next";
import { formatUsd } from "./cloud-trend-chart";
import {
	loadPlatformAlerts,
	loadPlatformStatus,
	type PlatformAlert,
	type PlatformStatus,
	STALE_AFTER_DAYS,
	syncAgeDays,
	utcMinute,
} from "./platform-status";

const SYNC_LABEL: Record<string, string> = {
	model: "Model usage",
	database: "Database queries",
};

const ALERT_LABEL: Record<string, string> = {
	threshold: "Threshold Reached",
	over_budget: "Over Budget",
	projected_overrun: "Heading Over",
	missing_price: "Missing Price",
	insufficient_data: "Not Enough Data",
};

type Part<T> =
	| { status: "loading" }
	| { status: "error"; message: string }
	| { status: "ready"; value: T };

function messageOf(error: unknown, fallback: string): string {
	return error instanceof Error ? error.message : fallback;
}

function useRead<T>(
	load: (apiPath: string, signal: AbortSignal) => Promise<T>,
	apiPath: string,
	fallback: string,
): Part<T> {
	const [state, setState] = useState<Part<T>>({ status: "loading" });
	useEffect(() => {
		const controller = new AbortController();
		setState({ status: "loading" });
		load(apiPath, controller.signal)
			.then((value) => {
				if (!controller.signal.aborted)
					setState({ status: "ready", value });
			})
			.catch((error: unknown) => {
				if (controller.signal.aborted) return;
				setState({
					status: "error",
					message: messageOf(error, fallback),
				});
			});
		return () => controller.abort();
	}, [load, apiPath, fallback]);
	return state;
}

interface PlatformStatusPanelProps {
	/** The same-origin proxy path to the cost plugin, with a trailing slash. */
	apiPath: string;
	/** The current time; fixed in tests. */
	now?: () => Date;
}

/**
 * How current the plugin's SEMOSS usage is, and the budget alerts that are open. Spend only
 * moves when usage is imported, so a stopped import would otherwise look like a quiet month.
 * The two reads are separate: one failing leaves the other.
 */
export function PlatformStatusPanel({
	apiPath,
	now,
}: PlatformStatusPanelProps) {
	const status = useRead(
		loadPlatformStatus,
		apiPath,
		"Unable to read the plugin's status.",
	);
	const alerts = useRead(
		loadPlatformAlerts,
		apiPath,
		"Unable to read the plugin's alerts.",
	);
	const moment = now?.() ?? new Date();
	return (
		<Card className="min-w-0" aria-label="Data And Alerts">
			<CardHeader>
				<CardTitle className="text-sm">Data And Alerts</CardTitle>
				<CardDescription>
					When the plugin last imported SEMOSS usage, and the budget
					alerts that are open.
				</CardDescription>
			</CardHeader>
			<CardContent className="space-y-3">
				<Freshness part={status} now={moment} />
				<Alerts part={alerts} />
			</CardContent>
		</Card>
	);
}

function Freshness({ part, now }: { part: Part<PlatformStatus>; now: Date }) {
	if (part.status === "loading") {
		return (
			<div className="space-y-2">
				<output>Loading Data Age...</output>
				<Skeleton className="h-10 w-full" />
			</div>
		);
	}
	if (part.status === "error") {
		return (
			<Muted className="block text-xs">
				The age of the data is unavailable: {part.message}
			</Muted>
		);
	}
	const { syncs, autosyncState, autosyncError } = part.value;
	if (syncs.length === 0) {
		return (
			<Alert>
				<AlertTitle>No Usage Has Been Imported Yet</AlertTitle>
				<AlertDescription>
					The plugin has not imported any SEMOSS usage, so nothing
					below it is zero: it is simply not collected. Run the first
					sync from the plugin.
				</AlertDescription>
			</Alert>
		);
	}
	return (
		<div className="space-y-1">
			<ul className="space-y-1 text-sm">
				{syncs.map((sync) => {
					const age = syncAgeDays(sync.lastSyncAt, now);
					const stale = age === null || age > STALE_AFTER_DAYS;
					return (
						<li key={sync.kind} className="flex flex-wrap gap-x-2">
							<span className="font-medium">
								{SYNC_LABEL[sync.kind] ?? sync.kind}
							</span>
							<span
								className={
									stale
										? "text-foreground font-medium"
										: "text-muted-foreground"
								}
							>
								{sync.lastSyncAt === null
									? "Never imported."
									: `Last imported ${utcMinute(sync.lastSyncAt)}${
											age === null
												? "."
												: ` (${age === 0 ? "today" : `${age} ${age === 1 ? "day" : "days"} ago`}).`
										}`}
								{stale &&
									` Older than ${STALE_AFTER_DAYS} days, so recent spend is probably missing: run a sync.`}
							</span>
						</li>
					);
				})}
			</ul>
			{autosyncState === "failed" && (
				<Alert variant="destructive">
					<AlertTitle>The Automatic Sync Failed</AlertTitle>
					<AlertDescription>
						{autosyncError ?? "No reason was given."}
					</AlertDescription>
				</Alert>
			)}
		</div>
	);
}

function Alerts({ part }: { part: Part<PlatformAlert[]> }) {
	if (part.status === "loading") return null;
	if (part.status === "error") {
		return (
			<Muted className="block text-xs">
				Alerts are unavailable: {part.message}
			</Muted>
		);
	}
	const open = part.value.filter((a) => !a.resolved && !a.acknowledged);
	const acknowledged = part.value.filter(
		(a) => !a.resolved && a.acknowledged,
	).length;
	if (open.length === 0) {
		return (
			<Muted className="block text-xs">
				No budget alert is open.
				{acknowledged > 0 &&
					` ${acknowledged} ${acknowledged === 1 ? "was" : "were"} acknowledged.`}
			</Muted>
		);
	}
	return (
		<div className="space-y-2">
			<p className="text-sm font-medium">
				{open.length} Open Budget{" "}
				{open.length === 1 ? "Alert" : "Alerts"}
			</p>
			<ul className="space-y-2">
				{open.map((alert) => (
					<li key={alert.id} className="space-y-0.5 text-sm">
						<span className="flex flex-wrap items-center gap-2">
							<Badge
								variant={
									alert.kind === "over_budget"
										? "destructive"
										: "secondary"
								}
							>
								{ALERT_LABEL[alert.kind] ?? alert.kind}
							</Badge>
							{alert.message}
						</span>
						<Muted className="block text-xs">
							Evaluated {utcMinute(alert.evaluatedAt)}.
							{alert.observedUsd !== null &&
								` Known spend ${formatUsd(alert.observedUsd)}.`}
							{alert.projectedUsd !== null &&
								` Projected ${formatUsd(alert.projectedUsd)}.`}
						</Muted>
					</li>
				))}
			</ul>
			<Muted className="block text-xs">
				Acknowledge an alert in the cost plugin.
				{acknowledged > 0 && ` ${acknowledged} more acknowledged.`}
			</Muted>
		</div>
	);
}
