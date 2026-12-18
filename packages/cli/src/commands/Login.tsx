import { Box, Text, useApp } from "ink";
import { useState } from "react";
import { Env, Insight } from "@semoss/sdk";
import { type KeyCredentials, saveCredentials } from "../auth/store.js";
import { AuthPrompt } from "../components/AuthPrompt.js";

type Status = "prompting" | "validating" | "done" | "error";

export function Login({
	profile = "default",
	server,
}: {
	profile?: string;
	server?: string;
}) {
	const { exit } = useApp();
	const [status, setStatus] = useState<Status>("prompting");
	const [message, setMessage] = useState("");

	async function handleCredentials(creds: KeyCredentials) {
		setStatus("validating");
		try {
			Env.update({
				MODULE: creds.module,
				ACCESS_KEY: creds.accessKey,
				SECRET_KEY: creds.secretKey,
				HEADLESS: true,
			});
			const insight = new Insight();

			// The SDK logs failures via console.warn internally; suppress it so the
			// raw stack trace doesn't leak — we surface a clean message below instead.
			const originalWarn = console.warn;
			console.warn = () => undefined;
			await insight.initialize({});
			console.warn = originalWarn;

			// isAuthorized is set to true before setupInsight() runs, so it stays true
			// even when setupInsight() fails with a 403. Check insight.error instead.
			if (insight.error) {
				throw insight.error;
			}
			if (!insight.isAuthorized || !insight.isReady) {
				throw new Error(
					"Credentials rejected — check your access key and secret key",
				);
			}

			// Only save after the server confirms the credentials are valid
			saveCredentials(creds, profile);
			setStatus("done");
			setMessage(creds.module);
			setTimeout(() => exit(), 100);
		} catch (err) {
			const raw = err instanceof Error ? err.message : String(err);
			const msg =
				raw.includes("<!doctype") ||
				raw.includes("not valid JSON") ||
				raw.includes("Unexpected token '<'")
					? `Could not reach the SEMOSS API — make sure your server URL ends with /Monolith (e.g. http://localhost:9090/Monolith)`
					: raw.includes("403")
						? `Access denied (403) — check your access key and secret key`
						: raw.includes("404") ||
								raw.includes("ECONNREFUSED") ||
								raw.includes("fetch failed")
							? `Could not connect to ${creds.module} — is the server running?`
							: raw;
			setStatus("error");
			setMessage(msg);
			setTimeout(() => exit(), 150);
		}
	}

	return (
		<Box flexDirection="column" gap={1} paddingY={1}>
			{status === "prompting" && (
				<AuthPrompt initialServer={server} onDone={handleCredentials} />
			)}
			{status === "validating" && (
				<Text color="cyan">⠙ Verifying credentials…</Text>
			)}
			{status === "done" && (
				<Text color="green">
					✓ Logged in to {message} — credentials saved to ~/.semoss/
				</Text>
			)}
			{status === "error" && <Text color="red">✗ {message}</Text>}
		</Box>
	);
}
