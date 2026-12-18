import { Box, Text, useApp } from "ink";
import { useState } from "react";
import { verifyNativeLogin } from "../auth/native.js";
import { saveNativeSession } from "../auth/store.js";
import { TextInput } from "../components/TextInput.js";

/** Verify native login and optionally retain the session for the current OS user. */
export function NativeLogin({
	server,
	persist,
	profile,
}: {
	server: string;
	persist: boolean;
	profile: string;
}) {
	const { exit } = useApp();
	const [username, setUsername] = useState("");
	const [input, setInput] = useState("");
	const [running, setRunning] = useState(false);
	const [account, setAccount] = useState("");
	const [error, setError] = useState("");

	async function submit(value: string) {
		if (!value || (!username && !value.trim())) return;
		setInput("");
		if (!username) {
			setUsername(value.trim());
			return;
		}
		setRunning(true);
		try {
			setAccount(
				await verifyNativeLogin(
					server,
					username,
					value,
					persist
						? (name) => saveNativeSession(profile, name)
						: undefined,
				),
			);
		} catch (err) {
			process.exitCode = 1;
			setError(
				err instanceof Error
					? err.message
					: "Native login check failed.",
			);
		} finally {
			exit();
		}
	}

	return (
		<Box flexDirection="column" paddingY={1}>
			<Text bold>Native login check: {server}</Text>
			{error ? (
				<Text color="red">{error}</Text>
			) : account ? (
				<Text color="green">
					Verified {account}.{" "}
					{persist
						? `Session saved to profile "${profile}".`
						: "Signed out; no credentials saved."}
				</Text>
			) : running ? (
				<Text>Checking native login...</Text>
			) : (
				<TextInput
					label={username ? "Password" : "Username"}
					secret={Boolean(username)}
					value={input}
					onChange={setInput}
					onSubmit={submit}
				/>
			)}
		</Box>
	);
}
