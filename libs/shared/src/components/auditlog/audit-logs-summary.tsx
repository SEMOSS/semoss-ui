import type React from "react";
import { useMemo } from "react";
import { useTranslation } from "@semoss/i18n";
import type { EventData } from "./common";

interface AuditLogsSummaryProps {
	logs: EventData[];
	totalCount: number;
}

const isSuccess = (status: EventData["status"]) =>
	Boolean(status) && status !== "false";

//Nearest-rank percentile over an ascending array.
const percentile = (sorted: number[], p: number) => {
	if (sorted.length === 0) return 0;
	const rank = Math.min(
		sorted.length - 1,
		Math.max(0, Math.ceil((p / 100) * sorted.length) - 1),
	);
	return sorted[rank];
};

//962 → "962ms", 37600 → "37.6s".
const formatLatency = (ms: number) =>
	ms >= 1000 ? `${(ms / 1000).toFixed(1)}s` : `${Math.round(ms)}ms`;

//2300 → "2.3K", 1_200_000 → "1.2M".
const formatCompact = (n: number) => {
	if (n >= 1_000_000) return `${(n / 1_000_000).toFixed(1)}M`;
	if (n >= 1000) return `${(n / 1000).toFixed(1)}K`;
	return String(n);
};

/**
 * A compact, single-line KPI strip for the audit logs — scannable metrics that sit
 * above the timeline without competing with it. totalCount is the server total
 * (all matched rows); the latency / error / token figures are computed over the
 * currently loaded page.
 */
export const AuditLogsSummary: React.FC<AuditLogsSummaryProps> = ({
	logs,
	totalCount,
}) => {
	const { t } = useTranslation("auditlog");
	const stats = useMemo(() => {
		const latencies = logs
			.map((log) => Number(log.latency))
			.filter((value) => Number.isFinite(value))
			.sort((a, b) => a - b);
		const tokens = logs.reduce(
			(sum, log) => sum + (Number(log.tokens) || 0),
			0,
		);
		const cacheReadTokens = logs.reduce(
			(sum, log) => sum + (Number(log.cacheReadTokens) || 0),
			0,
		);
		const cacheCreationTokens = logs.reduce(
			(sum, log) => sum + (Number(log.cacheCreationTokens) || 0),
			0,
		);
		const failures = logs.filter((log) => !isSuccess(log.status)).length;
		return {
			p50: percentile(latencies, 50),
			p95: percentile(latencies, 95),
			tokens,
			cacheReadTokens,
			cacheCreationTokens,
			failures,
		};
	}, [logs]);

	const metrics: {
		key: string;
		label: string;
		text: string;
		danger?: boolean;
	}[] = [
		{
			key: "events",
			label: t("summary.events"),
			text: totalCount.toLocaleString(),
		},
		{
			key: "shown",
			label: t("summary.shown"),
			text: logs.length.toLocaleString(),
		},
		{
			key: "errors",
			label: t("summary.errors"),
			text: String(stats.failures),
			danger: stats.failures > 0,
		},
		{
			key: "p50",
			label: t("summary.p50"),
			text: formatLatency(stats.p50),
		},
		{
			key: "p95",
			label: t("summary.p95"),
			text: formatLatency(stats.p95),
		},
		{
			key: "tokens",
			label: t("summary.tokens"),
			text: formatCompact(stats.tokens),
		},
		{
			key: "cacheRead",
			label: t("summary.cacheRead"),
			text: formatCompact(stats.cacheReadTokens),
		},
		{
			key: "cacheWrite",
			label: t("summary.cacheWrite"),
			text: formatCompact(stats.cacheCreationTokens),
		},
	];

	return (
		<div className="flex flex-col gap-2 px-1">
			<dl className="grid grid-cols-2 gap-x-8 gap-y-3 sm:grid-cols-4 xl:flex xl:flex-wrap">
				{metrics.map((metric) => (
					<div key={metric.key} className="flex flex-col gap-0.5">
						<dt className="text-muted-foreground text-xs">
							{metric.label}
						</dt>
						<dd
							className={`text-lg font-semibold tabular-nums ${metric.danger ? "text-destructive" : "text-foreground"}`}
						>
							{metric.text}
						</dd>
					</div>
				))}
			</dl>
			<p className="text-muted-foreground text-xs">
				{t("summary.currentPageHint")}
			</p>
		</div>
	);
};
