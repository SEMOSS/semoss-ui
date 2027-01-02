import {
	H4,
	Muted,
	Table,
	TableBody,
	TableCell,
	TableHead,
	TableHeader,
	TableRow,
} from "@semoss/ui";
import type { ModelLatency, OwnedApplication } from "./owned-summary";

/** Milliseconds in the unit a person reads: "850 ms", "1.24 s". */
export function formatLatency(ms: number): string {
	const whole = Math.round(ms);
	return whole < 1000
		? `${whole.toLocaleString()} ms`
		: `${(ms / 1000).toFixed(2)} s`;
}

/** A typical latency, or the reason there is none: nobody logged one, or too few did. */
export function latencyCell(
	latency: ModelLatency,
	value: number | null,
): string {
	if (value !== null) return formatLatency(value);
	return latency.knownResponses === 0 ? "Unavailable" : "Too Few Responses";
}

function tokens(value: number | null): string {
	return value === null ? "Unavailable" : value.toLocaleString();
}

/**
 * Tokens and latency per model for an app's owner, summed over everyone who used it. It names
 * no user and no single response; a latency the plugin withheld is said to be withheld, and a
 * count nobody reported reads Unavailable, never 0.
 */
export function AppModelUsage({
	application,
}: {
	application: OwnedApplication;
}) {
	const { models } = application;
	if (models.length === 0) return null;
	const withoutTokens = models.reduce(
		(sum, model) => sum + model.responsesWithoutTokens,
		0,
	);
	return (
		<div className="min-w-0 space-y-1">
			<H4 className="text-sm">Models</H4>
			{/* Six columns do not fit the settings pane beside the file tree and the assistant, so
			    the table scrolls sideways inside its own box instead of being cut off. */}
			<Table
				wrapperClassName="overflow-x-auto"
				className="min-w-[40rem] text-xs [&_td]:py-1 [&_th]:h-8"
			>
				<TableHeader>
					<TableRow>
						<TableHead scope="col">Model</TableHead>
						<TableHead scope="col" className="text-right">
							Responses
						</TableHead>
						<TableHead scope="col" className="text-right">
							Input Tokens
						</TableHead>
						<TableHead scope="col" className="text-right">
							Output Tokens
						</TableHead>
						<TableHead scope="col" className="text-right">
							Median Latency
						</TableHead>
						<TableHead scope="col" className="text-right">
							95th Percentile
						</TableHead>
					</TableRow>
				</TableHeader>
				<TableBody>
					{models.map((model) => (
						<TableRow key={model.modelId}>
							<TableCell>{model.label}</TableCell>
							<TableCell className="text-right tabular-nums">
								{model.responses.toLocaleString()}
							</TableCell>
							<TableCell className="text-right tabular-nums">
								{tokens(model.inputTokens)}
							</TableCell>
							<TableCell className="text-right tabular-nums">
								{tokens(model.outputTokens)}
							</TableCell>
							<TableCell className="text-right tabular-nums">
								{latencyCell(
									model.latency,
									model.latency.medianMs,
								)}
							</TableCell>
							<TableCell className="text-right tabular-nums">
								{latencyCell(
									model.latency,
									model.latency.p95Ms,
								)}
							</TableCell>
						</TableRow>
					))}
				</TableBody>
			</Table>
			<Muted className="block text-xs">
				Summed Over Everyone Who Used The App; Latency Covers Only
				Responses That Logged A Time.
				{withoutTokens > 0 &&
					` ${withoutTokens.toLocaleString()} ${withoutTokens === 1 ? "Response Has" : "Responses Have"} No Token Count, So The Token Figures May Be Lower Than The True Total.`}
				{application.modelsTruncated ||
				application.totalModels > models.length
					? ` Showing ${models.length.toLocaleString()} Of ${application.totalModels.toLocaleString()} Models.`
					: ""}
			</Muted>
		</div>
	);
}
