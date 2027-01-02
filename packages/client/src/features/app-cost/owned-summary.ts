import {
	CloudSummaryError,
	count,
	dollars,
	list,
	record,
	text,
} from "../enterprise-usage/cost-summary";

/**
 * What the SEMOSS cost plugin says about the applications the signed-in person owns:
 * `GET {apiPath}platform/owned/summary?start=…&end=…`.
 *
 * Each figure is summed over everyone who used the application; no user and no individual
 * operation is listed. Recorded cost and usage estimate are separate bases and are never added
 * together. An amount nobody could price is `null`, which means unavailable, never zero.
 */

export const OWNED_SUMMARY_PATH = "platform/owned/summary";

export interface UsageFigures {
	events: number;
	/** Dollars SEMOSS recorded, or null when nothing recorded a cost. */
	recordedUsd: number | null;
	/** Dollars estimated from usage and the administrator's rates, or null. */
	estimatedUsd: number | null;
	/** Operations with no price, left out of both amounts. */
	unpricedEvents: number;
	failures: number;
}

export interface OwnedDay extends UsageFigures {
	day: string;
	/** False for a day nobody used the application, so the page can say so. */
	hasUsage: boolean;
}

export interface OwnedKind extends UsageFigures {
	kind: string;
}

export interface OwnedResource extends UsageFigures {
	resourceId: string | null;
	label: string;
	kind: string;
}

/** How long a model took to answer, over the responses that logged a time. */
export interface ModelLatency {
	/** Responses that logged a time. */
	knownResponses: number;
	/** Null when none logged one, or too few did for the plugin to show a typical value. */
	medianMs: number | null;
	p95Ms: number | null;
}

/** One model's use in one application, summed over everyone; never a user or a single call. */
export interface OwnedModel {
	modelId: string;
	label: string;
	responses: number;
	/** Null when no response had its request logged; otherwise a lower bound, not a total. */
	inputTokens: number | null;
	outputTokens: number | null;
	/** Responses missing an input or an output count, so the sums above may be lower. */
	responsesWithoutTokens: number;
	latency: ModelLatency;
}

export interface OwnedApplication {
	applicationId: string;
	label: string;
	totals: UsageFigures;
	days: OwnedDay[];
	kinds: OwnedKind[];
	resources: OwnedResource[];
	totalResources: number;
	resourcesTruncated: boolean;
	/** Empty when the plugin is older than the model figures or the app used no model. */
	models: OwnedModel[];
	totalModels: number;
	modelsTruncated: boolean;
}

export interface OwnedSummary {
	start: string;
	end: string;
	/** False before the plugin has synced any usage: nothing is zero, nothing is known. */
	synced: boolean;
	applications: OwnedApplication[];
	notes: string[];
}

function flag(value: unknown, what: string): boolean {
	if (typeof value !== "boolean") {
		throw new CloudSummaryError(
			`The cost plugin sent an unexpected ${what}.`,
			"invalid",
		);
	}
	return value;
}

function figures(raw: Record<string, unknown>): UsageFigures {
	return {
		events: count(raw.events, "operation count"),
		recordedUsd: dollars(raw.recorded_usd, "recorded amount"),
		estimatedUsd: dollars(raw.estimated_usd, "estimated amount"),
		unpricedEvents: count(raw.unpriced_events, "unpriced count"),
		failures: count(raw.failures, "failure count"),
	};
}

/** A count the plugin may leave out because nobody reported it: null, never zero. */
function knownCount(value: unknown, what: string): number | null {
	return value === null ? null : count(value, what);
}

function parseModel(item: unknown): OwnedModel {
	const model = record(item, "model");
	const latency = record(model.latency, "latency");
	return {
		modelId: text(model.model_id, "model id"),
		label: text(model.label, "model name"),
		responses: count(model.responses, "response count"),
		inputTokens: knownCount(model.input_tokens, "input token count"),
		outputTokens: knownCount(model.output_tokens, "output token count"),
		responsesWithoutTokens: count(
			model.responses_without_tokens,
			"missing token count",
		),
		latency: {
			knownResponses: count(latency.known_responses, "latency count"),
			medianMs: dollars(latency.median_ms, "median latency"),
			p95Ms: dollars(latency.p95_ms, "95th percentile latency"),
		},
	};
}

/** Checks a response body field by field; anything unexpected is refused, never guessed at. */
export function parseOwnedSummary(body: unknown): OwnedSummary {
	const root = record(body, "answer");
	const window = record(root.window, "window");
	return {
		start: text(window.start, "window"),
		end: text(window.end, "window"),
		synced: flag(root.synced, "sync flag"),
		notes: list(root.notes, "notes").map((note) => text(note, "note")),
		applications: list(root.applications, "application list").map((raw) => {
			const application = record(raw, "application");
			return {
				applicationId: text(
					application.application_id,
					"application id",
				),
				label: text(application.label, "application name"),
				totals: figures(record(application.totals, "totals")),
				totalResources: count(
					application.total_resources,
					"resource count",
				),
				resourcesTruncated: flag(
					application.resources_truncated,
					"truncation flag",
				),
				// An older plugin has no model figures: none is shown, and nothing is refused.
				models:
					application.models === undefined
						? []
						: list(application.models, "model list").map(
								parseModel,
							),
				totalModels:
					application.total_models === undefined
						? 0
						: count(application.total_models, "model count"),
				modelsTruncated:
					application.models_truncated === undefined
						? false
						: flag(
								application.models_truncated,
								"model truncation flag",
							),
				days: list(application.days, "day list").map((item) => {
					const day = record(item, "day");
					return {
						...figures(day),
						day: text(day.day, "day"),
						hasUsage: flag(day.has_usage, "usage flag"),
					};
				}),
				kinds: list(application.kinds, "kind list").map((item) => {
					const kind = record(item, "kind");
					return { ...figures(kind), kind: text(kind.kind, "kind") };
				}),
				resources: list(application.resources, "resource list").map(
					(item) => {
						const resource = record(item, "resource");
						const id = resource.resource_id;
						return {
							...figures(resource),
							resourceId:
								id === null ? null : text(id, "resource id"),
							label: text(resource.label, "resource name"),
							kind: text(resource.kind, "kind"),
						};
					},
				),
			};
		}),
	};
}

/** Reads the owner summary through the same-origin proxy path, with the browser's own login. */
export async function loadOwnedSummary(
	apiPath: string,
	window: { start: string; end: string },
	signal?: AbortSignal,
): Promise<OwnedSummary> {
	const query = new URLSearchParams({
		start: window.start,
		end: window.end,
	});
	let response: Response;
	try {
		response = await fetch(`${apiPath}${OWNED_SUMMARY_PATH}?${query}`, {
			credentials: "same-origin",
			cache: "no-store",
			headers: { Accept: "application/json" },
			redirect: "error",
			signal,
		});
	} catch (error) {
		if (signal?.aborted) throw error;
		throw new CloudSummaryError(
			"The cost plugin could not be reached through the proxy.",
			"unavailable",
		);
	}
	if (response.status === 401) {
		throw new CloudSummaryError(
			"The cost plugin did not receive your SEMOSS sign-in. Sign in again, or ask an administrator to check that the proxy path is covered by the SEMOSS cookie.",
			"signed-out",
		);
	}
	if (!response.ok) {
		throw new CloudSummaryError(
			`The cost plugin answered HTTP ${response.status}.`,
			"unavailable",
		);
	}
	let body: unknown;
	try {
		body = await response.json();
	} catch {
		throw new CloudSummaryError(
			"The cost plugin sent an answer that is not JSON. Check the proxy path.",
			"invalid",
		);
	}
	return parseOwnedSummary(body);
}
