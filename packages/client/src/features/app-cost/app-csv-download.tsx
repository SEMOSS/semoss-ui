import { Button, Muted } from "@semoss/ui/next";
import { csvFileName, dailyCsv, resourcesCsv } from "./owned-csv";
import type { OwnedApplication, OwnedSummary } from "./owned-summary";

/** Saves text as a file without sending it anywhere: it is built in the browser. */
function save(name: string, csv: string) {
	const url = URL.createObjectURL(
		new Blob([csv], { type: "text/csv;charset=utf-8" }),
	);
	const link = document.createElement("a");
	link.href = url;
	link.download = name;
	link.rel = "noopener";
	document.body.append(link);
	link.click();
	link.remove();
	URL.revokeObjectURL(url);
}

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
					save(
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
					save(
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
