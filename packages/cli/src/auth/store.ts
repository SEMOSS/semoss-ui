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

const SEMOSS_DIR = join(homedir(), ".semoss");

export interface Credentials {
	module: string;
	accessKey: string;
	secretKey: string;
}

function profilePath(profile: string): string {
	if (profile === "default") return join(SEMOSS_DIR, "credentials.json");
	return join(SEMOSS_DIR, "profiles", `${profile}.json`);
}

export function loadCredentials(profile = "default"): Credentials | null {
	try {
		return JSON.parse(
			readFileSync(profilePath(profile), "utf8"),
		) as Credentials;
	} catch {
		return null;
	}
}

export function saveCredentials(creds: Credentials, profile = "default"): void {
	const path = profilePath(profile);
	mkdirSync(dirname(path), { recursive: true });
	writeFileSync(path, JSON.stringify(creds, null, 2), { mode: 0o600 });
}

export function deleteCredentials(profile = "default"): void {
	try {
		rmSync(profilePath(profile));
	} catch {
		// already gone
	}
}

export function listProfiles(): string[] {
	const profiles: string[] = [];
	if (existsSync(join(SEMOSS_DIR, "credentials.json")))
		profiles.push("default");
	try {
		for (const f of readdirSync(join(SEMOSS_DIR, "profiles")).filter((f) =>
			f.endsWith(".json"),
		)) {
			profiles.push(f.replace(".json", ""));
		}
	} catch {
		// no profiles dir yet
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
