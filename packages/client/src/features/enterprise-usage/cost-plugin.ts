/**
 * Runtime settings for the optional SEMOSS cost plugin, read from `cost-plugin.json` beside
 * the built client so a deployment can turn the Cost tab on without rebuilding:
 *
 *     {"enabled": true, "url": "https://costs.example.com", "apiPath": "/cost/"}
 *
 * `enabled` is a JSON boolean or the string `true`/`false`.
 *
 * `url` (optional) is the origin the framed page is served from: an HTTPS origin (or loopback
 * HTTP) with no credentials, path, query or fragment.
 *
 * `apiPath` (optional) is a path on this page's own origin that the deployment's proxy sends to
 * the plugin, for the native cost summary. It is same-origin, so the browser sends the SEMOSS
 * login it already holds and no cross-origin permission is needed. It starts with a single `/`
 * and holds only letters, digits and `/ _ . -`, with no `..`, query or fragment.
 *
 * An enabled plugin needs at least one of the two.
 */

export const COST_VIEW_PATH = "embed/applications";

export interface CostSettings {
	/** The framed page's origin with a trailing slash, or null when there is none. */
	frame: string | null;
	/** The same-origin proxy path with a trailing slash, or null when there is none. */
	apiPath: string | null;
}

/** The plugin's origin with a trailing slash, or null when it is off or has no framed page. */
export async function loadCostPlugin(
	signal?: AbortSignal,
): Promise<string | null> {
	return (await loadCostSettings(signal))?.frame ?? null;
}

const API_PATH = /^\/[A-Za-z0-9_./-]*$/;

/** Reads `cost-plugin.json`; null when the plugin is turned off. */
export async function loadCostSettings(
	signal?: AbortSignal,
): Promise<CostSettings | null> {
	const response = await fetch("./cost-plugin.json", {
		cache: "no-store",
		credentials: "same-origin",
		signal,
	});
	if (!response.ok) {
		throw new Error(
			`Cost plugin configuration returned HTTP ${response.status}.`,
		);
	}
	const config: unknown = await response.json();
	if (!config || typeof config !== "object" || !("enabled" in config)) {
		throw new Error("Cost plugin configuration requires an enabled flag.");
	}
	const enabled =
		typeof config.enabled === "string"
			? config.enabled.trim().toLowerCase()
			: config.enabled;
	if (enabled === false || enabled === "false") {
		return null;
	}
	if (enabled !== true && enabled !== "true") {
		throw new Error("Cost plugin enabled must be true or false.");
	}
	const hasUrl = "url" in config && config.url !== undefined;
	const hasPath = "apiPath" in config && config.apiPath !== undefined;
	if (!hasUrl && !hasPath) {
		throw new Error(
			"An enabled cost plugin requires a service URL or an API path.",
		);
	}
	return {
		frame: hasUrl ? parseOrigin(config.url) : null,
		apiPath: hasPath ? parseApiPath(config.apiPath) : null,
	};
}

function parseOrigin(value: unknown): string {
	if (typeof value !== "string") {
		throw new Error("An enabled cost plugin requires a service URL.");
	}
	let url: URL;
	try {
		url = new URL(value);
	} catch {
		throw new Error("The cost plugin URL is not a valid URL.");
	}
	const loopback = ["127.0.0.1", "[::1]"].includes(url.hostname);
	if (
		(url.protocol !== "https:" &&
			!(url.protocol === "http:" && loopback)) ||
		url.username ||
		url.password ||
		url.search ||
		url.hash ||
		url.pathname !== "/"
	) {
		throw new Error(
			"The cost plugin URL must be an HTTPS origin or loopback HTTP origin.",
		);
	}
	return url.href;
}

function parseApiPath(value: unknown): string {
	if (
		typeof value !== "string" ||
		!API_PATH.test(value) ||
		value.startsWith("//") ||
		value.split("/").includes("..")
	) {
		throw new Error(
			"The cost plugin API path must be a path on this origin, such as /cost/.",
		);
	}
	return value.endsWith("/") ? value : `${value}/`;
}

/** The compact usage-by-application page the plugin serves for embedding. */
export function costViewUrl(origin: string): string {
	return `${origin}${COST_VIEW_PATH}`;
}
