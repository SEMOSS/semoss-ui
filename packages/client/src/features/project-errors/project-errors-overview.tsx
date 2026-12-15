import { useTranslation } from "@semoss/i18n";
import { Card, CardContent, CardHeader, CardTitle } from "@semoss/ui/next";

interface ProjectErrorsOverviewProps {
	/** Model attempts do not establish whether the calling workflow stopped. */
	engine?: boolean;
	/** Counts for the filters selected above the list. */
	data: {
		total: number;
		stopped: number;
		types: { errorType: string; count: number }[];
	};
}

/** Ranks error types by frequency across all occurrences matching the active filters. */
export function ProjectErrorsOverview({
	data,
	engine = false,
}: ProjectErrorsOverviewProps) {
	const { t, i18n } = useTranslation("projectErrors");
	const types = data.types;
	const peak = Math.max(1, ...types.map(({ count }) => count));
	const numbers = new Intl.NumberFormat(i18n.resolvedLanguage);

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
				{!engine && (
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
				)}
			</div>
			<Card className="gap-3 py-4 lg:col-span-2">
				<CardHeader>
					<CardTitle className="text-sm">{t("trend")}</CardTitle>
				</CardHeader>
				<CardContent>
					<ul
						aria-label={t("trend")}
						className="flex max-h-64 flex-col gap-3 overflow-y-auto"
					>
						{types.map(({ errorType, count }) => (
							<li key={errorType} className="flex flex-col gap-1">
								<div className="flex justify-between gap-2 text-xs">
									<span className="font-mono break-all">
										{errorType}
									</span>
									<span className="tabular-nums">
										{numbers.format(count)}
									</span>
								</div>
								<div className="bg-muted h-3 rounded-sm">
									<div
										aria-hidden
										className="bg-chart-1 h-full rounded-sm"
										style={{
											width: `${(count / peak) * 100}%`,
										}}
									/>
								</div>
							</li>
						))}
					</ul>
				</CardContent>
			</Card>
		</div>
	);
}
