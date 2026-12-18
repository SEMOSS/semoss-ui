import { Box, Text, useApp } from "ink";
import { useEffect, useState } from "react";
import { Env, Insight } from "@semoss/sdk";
import {
	authenticate,
	listProfiles,
	resolveCredentials,
} from "../auth/store.js";

type UserInfo = { name: string; username: string; email: string };
type Status = "loading" | "done" | "error";

export function Whoami({ profile = "default" }: { profile?: string }) {
	const { exit } = useApp();
	const creds = resolveCredentials(profile);
	const profiles = listProfiles();
	const [status, setStatus] = useState<Status>(creds ? "loading" : "done");
	const [userInfo, setUserInfo] = useState<UserInfo | null>(null);
	const [error, setError] = useState("");

	// biome-ignore lint/correctness/useExhaustiveDependencies: mount-only effect; CLI exits after whoami
	useEffect(() => {
		if (!creds) {
			setTimeout(() => exit(), 100);
			return;
		}

		(async () => {
			try {
				const account = await authenticate(creds, profile);
				if (account) {
					setUserInfo({ name: "", username: account, email: "" });
					return;
				}
				const originalWarn = console.warn;
				console.warn = () => undefined;
				const insight = new Insight();
				await insight.initialize({});
				console.warn = originalWarn;

				if (!insight.error && insight.isAuthorized) {
					// Run the same pixel getUserInfo() uses internally
					const { pixelReturn } = await insight.actions.run<
						[Record<string, Record<string, unknown>>]
					>("META | GetUserInfo()");
					const logins = pixelReturn[0]?.output ?? {};
					// logins is keyed by provider (e.g. "NATIVE"); pick the first entry
					const record = Object.values(logins)[0] as
						| Record<string, unknown>
						| undefined;
					if (record) {
						setUserInfo({
							name: String(record.name ?? ""),
							username: String(record.username ?? ""),
							email: String(record.email ?? ""),
						});
					}
				}
			} catch (err) {
				process.exitCode = 1;
				setError(err instanceof Error ? err.message : String(err));
			} finally {
				setStatus("done");
				setTimeout(() => exit(), 100);
			}
		})();
	}, []);

	if (error) return <Text color="red">{error}</Text>;
	const maskedKey =
		creds && "accessKey" in creds
			? creds.accessKey.length > 8
				? `${"•".repeat(8)}…${creds.accessKey.slice(-4)}`
				: "•".repeat(creds.accessKey.length)
			: "";

	if (!creds) {
		return (
			<Box flexDirection="column" paddingY={1}>
				<Text color="yellow">
					Not logged in. Run smss login to authenticate.
				</Text>
			</Box>
		);
	}

	if (status === "loading") {
		return (
			<Box paddingY={1}>
				<Text color="cyan">⠙ Fetching user info…</Text>
			</Box>
		);
	}

	return (
		<Box flexDirection="column" paddingY={1} gap={1}>
			<Text bold color="green">
				✓ Logged in
			</Text>
			{userInfo?.name && (
				<Box gap={2}>
					<Text bold>Name </Text>
					<Text>{userInfo.name}</Text>
				</Box>
			)}
			{userInfo?.username && (
				<Box gap={2}>
					<Text bold>Username </Text>
					<Text>{userInfo.username}</Text>
				</Box>
			)}
			{userInfo?.email && (
				<Box gap={2}>
					<Text bold>Email </Text>
					<Text>{userInfo.email}</Text>
				</Box>
			)}
			<Box gap={2}>
				<Text bold>Server </Text>
				<Text>{Env.MODULE}</Text>
			</Box>
			<Box gap={2}>
				<Text bold>
					{maskedKey ? "Access Key " : "Authentication "}
				</Text>
				<Text>{maskedKey || "Native session"}</Text>
			</Box>
			<Box gap={2}>
				<Text bold>Profile </Text>
				<Text>{profile}</Text>
			</Box>
			{profiles.length > 1 && (
				<Box gap={2}>
					<Text bold>All Profiles</Text>
					<Text>{profiles.join(", ")}</Text>
				</Box>
			)}
		</Box>
	);
}
