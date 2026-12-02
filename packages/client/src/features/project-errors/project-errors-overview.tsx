import { useTranslation } from "@semoss/i18n";
import { Card, CardContent, CardHeader, CardTitle } from "@semoss/ui/next";
import { projectErrorTrend } from "./project-errors-model";

interface ProjectErrorsOverviewProps {
	/** Counts for the filters selected above the list. */
	data: {
		total: number;
		stopped: number;
		days: { date: string; count: number }[];
	};
	/** Determines the number of days shown in the chart. */
	range: string;
}

/** Shows filtered totals and the recent UTC error trend. */
export function ProjectErrorsOverview({
	data,
	range,
}: ProjectErrorsOverviewProps) {
	const { t, i18n } = useTranslation("projectErrors");
	const days = projectErrorTrend(data.days, range, Date.now());
	const peak = Math.max(1, ...days.map(({ count }) => count));
	const numbers = new Intl.NumberFormat(i18n.resolvedLanguage);
	const date = new Intl.DateTimeFormat(i18n.resolvedLanguage, {
		month: "short",
		day: "numeric",
		timeZone: "UTC",
	});
	return (
		<div className="grid gap-3 lg:grid-cols-3">
			<div className="grid grid-cols-2 gap-3 lg:grid-cols-1">
				<Card className="gap-2 py-4">
					<CardHeader>
						<CardTitle className="text-sm">{t("total")}</CardTitle>
					</CardHeader>
					<CardContent>
						<p className="text-3xl font-semibold tabular-nums">
							{numbers.format(data.total)}
						</p>
					</CardContent>
				</Card>
				<Card className="gap-2 py-4">
					<CardHeader>
						<CardTitle className="text-sm">
							{t("stopped")}
						</CardTitle>
					</CardHeader>
					<CardContent>
						<p className="text-destructive text-3xl font-semibold tabular-nums">
							{numbers.format(data.stopped)}
						</p>
					</CardContent>
				</Card>
			</div>
			<Card className="gap-3 py-4 lg:col-span-2">
				<CardHeader>
					<CardTitle className="text-sm">{t("trend")}</CardTitle>
				</CardHeader>
				<CardContent>
					<div
						className="text-muted-foreground flex justify-between text-xs tabular-nums"
						aria-hidden
					>
						<span>{numbers.format(peak)}</span>
					</div>
					<ul
						aria-label={t("trend")}
						className="border-border flex h-28 items-end gap-1 border-b px-1"
					>
						{days.map(({ date: day, count }) => (
							<li
								key={day}
								className="flex h-full flex-1 items-end"
								title={`${date.format(new Date(day))} · ${numbers.format(count)}`}
							>
								<span className="sr-only">{`${date.format(new Date(day))} · ${numbers.format(count)}`}</span>
								<div
									aria-hidden
									className="bg-chart-1 mx-auto w-full max-w-12 rounded-t-sm"
									style={{
										height: `${(count / peak) * 100}%`,
									}}
								/>
							</li>
						))}
					</ul>
					<div
						className="text-muted-foreground mt-2 flex justify-between text-xs"
						aria-hidden
					>
						{days.length > 1 && (
							<span>{date.format(new Date(days[0].date))}</span>
						)}
						<span>
							{date.format(new Date(days[days.length - 1].date))}
						</span>
					</div>
				</CardContent>
			</Card>
		</div>
	);
}
