import childProcess from "node:child_process";
import { createHash } from "node:crypto";

const service = "org.semoss.cli.native";

function security(args: string[], input?: string) {
	const result = childProcess.spawnSync("/usr/bin/security", args, {
		input,
		encoding: "utf8",
		timeout: 60000,
	});
	if (result.status !== 0) {
		throw new Error(
			"macOS Keychain operation failed. Check Keychain access and try again.",
		);
	}
	return result.stdout.trim();
}

/** Scope the Keychain item to this profile without putting user input in a command. */
export function macSession(profilePath: string) {
	const account = createHash("sha256").update(profilePath).digest("hex");
	const selector = ["-s", service, "-a", account];
	return {
		save(data: string) {
			// Interactive mode keeps the session off argv. Apple's security tool reads 4096-byte lines.
			const encoded = Buffer.from(data).toString("base64");
			const input = `add-generic-password -U ${selector.join(" ")} -T "" -w ${encoded}\n`;
			if (input.length >= 4096) {
				throw new Error(
					"This session is too large for macOS Keychain CLI storage.",
				);
			}
			security(["-i"], input);
		},
		read() {
			const encoded = security([
				"find-generic-password",
				...selector,
				"-w",
			]);
			return Buffer.from(encoded, "base64").toString();
		},
		remove() {
			security(["delete-generic-password", ...selector]);
		},
	};
}
