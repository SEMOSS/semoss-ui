import { Button, Muted } from "@semoss/ui/next";
import { saveCsv } from "../enterprise-usage/save-csv";
import { csvFileName, dailyCsv, resourcesCsv } from "./owned-csv";
import type { OwnedApplication, OwnedSummary } from "./owned-summary";

/** Two downloads of what is on the page: the days and the resources, as shown. */
export function AppCsvDownload({
	application,
	summary,
}: {
	application: OwnedApplication;
	summary: OwnedSummary;
}) {
	return (
		<div className="flex flex-wrap items-center gap-2">
			<Button
				size="sm"
				variant="outline"
				disabled={application.days.length === 0}
				onClick={() =>
					saveCsv(
						csvFileName("daily", application, summary),
						dailyCsv(application),
					)
				}
			>
				Download Daily Values (CSV)
			</Button>
			<Button
				size="sm"
				variant="outline"
				disabled={application.resources.length === 0}
				onClick={() =>
					saveCsv(
						csvFileName("resources", application, summary),
						resourcesCsv(application, summary),
					)
				}
			>
				Download Resources (CSV)
			</Button>
			<Muted className="text-xs">
				A blank cell means unavailable, not zero.
			</Muted>
		</div>
	);
}
