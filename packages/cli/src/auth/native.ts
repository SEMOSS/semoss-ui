import {
	Env,
	getLogins,
	getSystemConfig,
	HttpError,
	login,
	logout,
} from "@semoss/sdk";

/** Require an explicit, secure destination before prompting for a password. */
export function nativeServer(server: unknown): string {
	if (typeof server !== "string" || !URL.canParse(server)) {
		throw new Error(
			"Native login requires --server URL (including /Monolith).",
		);
	}
	const url = new URL(server);
	const local = ["localhost", "127.0.0.1", "[::1]"].includes(url.hostname);
	if (
		(url.protocol !== "https:" && !(local && url.protocol === "http:")) ||
		url.username ||
		url.password ||
		url.search ||
		url.hash
	) {
		throw new Error(
			"Use HTTPS (or HTTP on localhost) without credentials, query, or fragment.",
		);
	}
	return url.href.replace(/\/+$/, "");
}

/** Sign out after verification unless the caller successfully retained the session. */
export async function verifyNativeLogin(
	server: string,
	username: string,
	password: string,
	retain?: (account: string) => void,
) {
	Env.update({ MODULE: server, HEADLESS: true });
	const config = await getSystemConfig();
	if (
		!config.availableProviders?.some(
			({ provider }) => provider === "native",
		)
	) {
		throw new Error("This server does not advertise native SEMOSS login.");
	}
	try {
		await login(username, password);
	} catch (error) {
		// Do not echo a server response that could include submitted fields.
		const status =
			error instanceof HttpError ? ` (HTTP ${error.status})` : "";
		throw new Error(
			`Native login failed${status}. Check the server and credentials.`,
		);
	}
	let retained = false;
	try {
		const account = (await getLogins()).NATIVE;
		if (!account?.trim()) {
			throw new Error("The server did not confirm a native session.");
		}
		if (retain) {
			retain(account);
			retained = true;
		}
		return account;
	} finally {
		if (!retained) await logout();
	}
}
