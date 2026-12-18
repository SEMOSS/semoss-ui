import {
	existsSync,
	mkdirSync,
	readdirSync,
	readFileSync,
	rmSync,
	writeFileSync,
} from "node:fs";
import { homedir } from "node:os";
import { dirname, join } from "node:path";
import { CSRF, Env, getLogins, logout } from "@semoss/sdk";
import { macSession } from "./macos.js";
import { nativeServer } from "./native.js";
import { windowsProtection } from "./windows.js";

const SEMOSS_DIR = join(homedir(), ".semoss");
const KEYCHAIN = "macos-keychain";

/** Key-based credentials, including existing profiles and CI variables. */
export interface KeyCredentials {
	module: string;
	accessKey: string;
	secretKey: string;
}

/** Native profiles hold a DPAPI ciphertext or a macOS Keychain marker. */
export type Credentials = KeyCredentials | { nativeSession: string };

function profilePath(profile: string): string {
	if (typeof profile !== "string" || !profile || /[\\/:]/.test(profile))
		throw new Error("Invalid profile name.");
	if (profile === "default") return join(SEMOSS_DIR, "credentials.json");
	return join(SEMOSS_DIR, "profiles", `${profile}.json`);
}

function loadCredentials(profile: string): Credentials | null {
	const path = profilePath(profile);
	if (!existsSync(path)) return null;
	const saved = JSON.parse(readFileSync(path, "utf8"));
	if (typeof saved?.nativeSession === "string")
		return { nativeSession: saved.nativeSession };
	if (
		typeof saved?.module === "string" &&
		typeof saved.accessKey === "string" &&
		typeof saved.secretKey === "string"
	)
		return saved;
	throw new Error(`Invalid credentials for profile "${profile}".`);
}

/** Persist a validated profile without replacing a different login method. */
export function saveCredentials(creds: Credentials, profile = "default"): void {
	const previous = loadCredentials(profile);
	if (previous && "nativeSession" in previous !== "nativeSession" in creds) {
		throw new Error(
			"Profile uses another login method. Choose a different --profile or log out first.",
		);
	}
	const path = profilePath(profile);
	mkdirSync(dirname(path), { recursive: true });
	writeFileSync(path, JSON.stringify(creds, null, 2), { mode: 0o600 });
}

/** Protect the server and account together with the session to prevent retargeting. */
export function saveNativeSession(profile: string, account: string) {
	if (!CSRF.cookie)
		throw new Error("The server did not return a session cookie.");
	const data = JSON.stringify({
		profile,
		module: Env.MODULE,
		account,
		cookie: CSRF.cookie,
	});
	if (process.platform === "darwin") {
		const path = profilePath(profile);
		const previous = loadCredentials(profile);
		if (
			previous &&
			(!("nativeSession" in previous) ||
				previous.nativeSession !== KEYCHAIN)
		) {
			throw new Error(
				"Profile already in use. Choose another --profile or log out first.",
			);
		}
		if (!previous) saveCredentials({ nativeSession: KEYCHAIN }, profile);
		try {
			macSession(path).save(data);
		} catch (error) {
			if (!previous) rmSync(path, { force: true });
			throw error;
		}
		return;
	}
	saveCredentials(
		{ nativeSession: windowsProtection("Protect", data) },
		profile,
	);
}

function restoreSession(stored: string, profile: string) {
	const session = JSON.parse(
		stored === KEYCHAIN
			? macSession(profilePath(profile)).read()
			: windowsProtection("Unprotect", stored),
	);
	if (
		session?.profile !== profile ||
		typeof session.account !== "string" ||
		!session.account ||
		typeof session.cookie !== "string" ||
		!session.cookie
	) {
		throw new Error("Invalid native session. Log in again.");
	}
	Env.update({
		MODULE: nativeServer(session.module),
		HEADLESS: true,
		ACCESS_KEY: "",
		SECRET_KEY: "",
	});
	CSRF.token = "";
	CSRF.cookie = session.cookie;
	return { account: session.account, cookie: session.cookie };
}

/** Configure the SDK and check the saved identity before any project operations. */
export async function authenticate(creds: Credentials, profile: string) {
	if ("nativeSession" in creds) {
		const session = restoreSession(creds.nativeSession, profile);
		let account: string | undefined;
		try {
			account = (await getLogins()).NATIVE;
		} catch (cause) {
			throw new Error(
				"Cannot verify native session. Check the server or run login --native --persist again.",
				{ cause },
			);
		}
		if (account !== session.account) {
			throw new Error(
				"Native session expired or account changed. Run login --native --persist again.",
			);
		}
		if (CSRF.cookie !== session.cookie) saveNativeSession(profile, account);
		return account;
	}
	Env.update({
		MODULE: creds.module,
		HEADLESS: true,
		ACCESS_KEY: creds.accessKey,
		SECRET_KEY: creds.secretKey,
	});
	return null;
}

/** Keep the marker if Keychain deletion fails so logout can be retried. */
export async function deleteCredentials(profile: string) {
	const path = profilePath(profile);
	const creds = loadCredentials(profile);
	try {
		if (creds && "nativeSession" in creds) {
			restoreSession(creds.nativeSession, profile);
			await logout();
		}
	} finally {
		if (
			creds &&
			"nativeSession" in creds &&
			creds.nativeSession === KEYCHAIN
		) {
			macSession(path).remove();
		}
		rmSync(path, { force: true });
	}
}

/** List local profiles, including the legacy default file. */
export function listProfiles(): string[] {
	const profiles: string[] = [];
	if (existsSync(join(SEMOSS_DIR, "credentials.json")))
		profiles.push("default");
	const directory = join(SEMOSS_DIR, "profiles");
	if (existsSync(directory)) {
		for (const f of readdirSync(directory).filter((f) =>
			f.endsWith(".json"),
		)) {
			profiles.push(f.replace(".json", ""));
		}
	}
	return profiles;
}

/** Checks CI env vars first, then falls back to the stored profile. */
export function resolveCredentials(profile = "default"): Credentials | null {
	if (
		process.env.SEMOSS_MODULE &&
		process.env.SEMOSS_ACCESS_KEY &&
		process.env.SEMOSS_SECRET_KEY
	) {
		return {
			module: process.env.SEMOSS_MODULE,
			accessKey: process.env.SEMOSS_ACCESS_KEY,
			secretKey: process.env.SEMOSS_SECRET_KEY,
		};
	}
	return loadCredentials(profile);
}
