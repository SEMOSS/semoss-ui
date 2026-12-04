import { Box, Text, useApp } from "ink";
import { useMemo, useRef, useState } from "react";
import { Env, Insight } from "@semoss/sdk";
import { type Credentials, resolveCredentials } from "../auth/store.js";
import { AuthPrompt } from "../components/AuthPrompt.js";
import { type Task, TaskList } from "../components/TaskList.js";
import { TextInput } from "../components/TextInput.js";
import { saveConfig } from "../config.js";

type Phase = "auth" | "name" | "running" | "done" | "error";

export function Init({
	name: initialName,
	template,
	profile = "default",
	config: configPath = "smss.json",
}: {
	name?: string;
	template?: string;
	profile?: string;
	config?: string;
}) {
	const { exit } = useApp();
	const existingCreds = resolveCredentials(profile);

	const [phase, setPhase] = useState<Phase>(() => {
		if (!existingCreds) return "auth";
		if (!initialName) return "name";
		return "running";
	});

	const [creds, setCreds] = useState<Credentials | null>(existingCreds);
	const [appName, setAppName] = useState(initialName ?? "");
	const [nameInput, setNameInput] = useState("");
	const [errorMsg, setErrorMsg] = useState("");
	const insight = useRef(new Insight());

	// biome-ignore lint/correctness/useExhaustiveDependencies: tasks capture state at the moment phase becomes "running"
	const tasks = useMemo((): Task[] => {
		return [
			{
				title: "Connecting to server",
				run: async () => {
					if (!creds)
						throw new Error(
							"No credentials — run smss login first",
						);
					const c = creds;
					Env.update({
						MODULE: c.module,
						ACCESS_KEY: c.accessKey,
						SECRET_KEY: c.secretKey,
						HEADLESS: true,
					});
					await insight.current.initialize({});
					if (insight.current.error) throw insight.current.error;
					if (
						!insight.current.isAuthorized ||
						!insight.current.isReady
					) {
						throw new Error(
							"Not authorized — run smss login to re-authenticate",
						);
					}
				},
			},
			{
				title: `Creating app "${appName}"`,
				run: async (ctx) => {
					const { pixelReturn } = await insight.current.actions.run<
						[{ project_id: string }]
					>(`CreateProject(project=["${appName}"])`);
					const appId = pixelReturn[0]?.output?.project_id;
					if (!appId)
						throw new Error("Server did not return an app ID");
					ctx.appId = appId;
				},
			},
			{
				title: `Saving ${configPath}`,
				run: async (ctx) => {
					saveConfig(
						{
							name: appName,
							app: ctx.appId as string,
							deploy: {
								ignore: [
									"node_modules/**",
									"dist/**",
									"*.local",
								],
							},
						},
						configPath,
					);
				},
			},
		];
	}, [phase === "running" ? "running" : ""]);

	function handleDone(err?: Error) {
		if (err) {
			setErrorMsg(err.message);
			setPhase("error");
		} else {
			setPhase("done");
		}
		setTimeout(() => exit(err), 300);
	}

	return (
		<Box flexDirection="column" paddingY={1}>
			{phase === "auth" && (
				<AuthPrompt
					onDone={(c) => {
						setCreds(c);
						setPhase(initialName ? "running" : "name");
					}}
				/>
			)}

			{phase === "name" && (
				<Box flexDirection="column" gap={1}>
					<Text bold>Initialize a new SEMOSS app</Text>
					{template && <Text dimColor>Template: {template}</Text>}
					<TextInput
						label="App name"
						value={nameInput}
						onChange={setNameInput}
						onSubmit={(v) => {
							if (!v.trim()) return;
							setAppName(v.trim());
							setPhase("running");
						}}
					/>
				</Box>
			)}

			{phase === "running" && (
				<Box flexDirection="column">
					<Text bold>Initializing "{appName}"</Text>
					<TaskList tasks={tasks} onDone={handleDone} />
				</Box>
			)}

			{phase === "done" && (
				<Text color="green">
					✓ App created — ID saved to {configPath}
				</Text>
			)}

			{phase === "error" && <Text color="red">✗ {errorMsg}</Text>}
		</Box>
	);
}
