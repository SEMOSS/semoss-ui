import { type Change, changeBetween } from "../app-cost/owned-periods";
import type { CloudSeries } from "./cost-summary";

/**
 * A cloud's estimate against the period before it. Only known amounts are compared, and only
 * when the two periods are alike enough to compare: a period with half its days synced looks
 * like a big drop, which is a gap in the data and not a change in the spend.
 */

/** The sum of a cloud's known days, or null when no day has a known amount. */
export function knownTotal(cloud: CloudSeries): number | null {
	const known = cloud.days.filter((item) => item.knownUsd !== null);
	if (known.length === 0) return null;
	return known.reduce((sum, item) => sum + (item.knownUsd ?? 0), 0);
}

/** The latest day that has any estimate line, priced or not, or null when there is none. */
export function latestEstimateDay(cloud: CloudSeries): string | null {
	const days = cloud.days
		.filter((item) => item.knownUsd !== null || item.unpricedLines > 0)
		.map((item) => item.day)
		.sort();
	return days.at(-1) ?? null;
}

export interface Mover {
	service: string;
	currentUsd: number;
	beforeUsd: number;
	change: Change;
}

export type CloudComparison =
	/** Nothing to say: the cloud has no estimate in this period. */
	| { kind: "none" }
	/** The earlier period has no estimate, or the two are not alike enough to compare. */
	| { kind: "withheld"; reason: string }
	| {
			kind: "compared";
			currentUsd: number | null;
			beforeUsd: number | null;
			change: Change;
			movers: Mover[];
			/** Said aloud beside the figures so a partial comparison is never read as whole. */
			caveats: string[];
	  };

const MOVERS = 5;

export function compareCloud(
	current: CloudSeries,
	currentDays: number,
	before: CloudSeries | undefined,
	beforeDays: number,
): CloudComparison {
	if (current.daysWithEstimates === 0) return { kind: "none" };
	if (!before || before.daysWithEstimates === 0) {
		return {
			kind: "withheld",
			reason: "Nothing is stored for the period before, or it was not synced yet, so there is nothing to compare with.",
		};
	}
	const whole =
		current.daysWithEstimates === currentDays &&
		before.daysWithEstimates === beforeDays;
	const alike =
		currentDays === beforeDays &&
		current.daysWithEstimates === before.daysWithEstimates;
	if (!whole && !alike) {
		return {
			kind: "withheld",
			reason: `Not compared: estimates cover ${current.daysWithEstimates} of ${currentDays} days now and ${before.daysWithEstimates} of ${beforeDays} before, so a difference could be missing days and not a change in spend.`,
		};
	}
	const caveats: string[] = [];
	if (!whole) {
		caveats.push(
			`Both periods have estimates for ${current.daysWithEstimates} of ${currentDays} days.`,
		);
	}
	if (currentDays !== beforeDays) {
		caveats.push(
			`The periods differ in length (${currentDays} days and ${beforeDays} days before).`,
		);
	}
	const unpriced =
		current.services.reduce((sum, item) => sum + item.unpricedLines, 0) +
		before.services.reduce((sum, item) => sum + item.unpricedLines, 0);
	if (unpriced > 0) {
		caveats.push(
			"Lines with no price are left out of both periods, so the real change can differ.",
		);
	}
	const earlier = new Map(
		before.services.map((item) => [item.service, item.knownUsd]),
	);
	const names = new Set([
		...current.services.map((item) => item.service),
		...earlier.keys(),
	]);
	const now = new Map(
		current.services.map((item) => [item.service, item.knownUsd]),
	);
	const movers = [...names]
		.map((service): Mover => {
			const currentUsd = now.get(service) ?? 0;
			const beforeUsd = earlier.get(service) ?? 0;
			return {
				service,
				currentUsd,
				beforeUsd,
				change: changeBetween(currentUsd, beforeUsd),
			};
		})
		.filter((mover) => mover.change.kind !== "same")
		.sort(
			(a, b) =>
				Math.abs(b.currentUsd - b.beforeUsd) -
					Math.abs(a.currentUsd - a.beforeUsd) ||
				a.service.localeCompare(b.service),
		)
		.slice(0, MOVERS);
	const currentUsd = knownTotal(current);
	const beforeUsd = knownTotal(before);
	return {
		kind: "compared",
		currentUsd,
		beforeUsd,
		change: changeBetween(currentUsd, beforeUsd),
		movers,
		caveats,
	};
}
