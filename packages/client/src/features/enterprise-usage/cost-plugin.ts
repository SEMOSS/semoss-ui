/**
 * Runtime settings for the optional SEMOSS cost plugin, read from `cost-plugin.json` beside
 * the built client so a deployment can turn the Cost tab on without rebuilding:
 *
 *     {"enabled": true, "url": "https://costs.example.com"}
 *
 * `enabled` is a JSON boolean or the string `true`/`false`. `url` must be an HTTPS origin
 * (or loopback HTTP) with no credentials, path, query or fragment.
 */

export const COST_VIEW_PATH = "embed/applications";

/** The plugin's origin with a trailing slash, or null when the plugin is turned off. */
export async function loadCostPlugin(
	signal?: AbortSignal,
): Promise<string | null> {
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
	if (!("url" in config) || typeof config.url !== "string") {
		throw new Error("An enabled cost plugin requires a service URL.");
	}
	let url: URL;
	try {
		url = new URL(config.url);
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

/** The compact usage-by-application page the plugin serves for embedding. */
export function costViewUrl(origin: string): string {
	return `${origin}${COST_VIEW_PATH}`;
}
