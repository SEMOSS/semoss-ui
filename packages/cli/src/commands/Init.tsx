import AdmZip from "adm-zip";
import { Box, Text, useApp } from "ink";
import { useMemo, useRef, useState } from "react";
import { existsSync, mkdirSync, writeFileSync } from "node:fs";
import { dirname, join } from "node:path";
import { CSRF, Env, Insight } from "@semoss/sdk";
import { type Credentials, resolveCredentials } from "../auth/store.js";
import { AuthPrompt } from "../components/AuthPrompt.js";
import { type Task, TaskList } from "../components/TaskList.js";
import { TextInput } from "../components/TextInput.js";
import { saveConfig } from "../config.js";

type Phase = "auth" | "name" | "confirm" | "running" | "done" | "error";

/** Returns true when a smss.json config file already exists in the cwd. */
function configExists(configPath: string): boolean {
	try {
		return existsSync(join(process.cwd(), configPath));
	} catch {
		return false;
	}
}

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
		return configExists(configPath) ? "confirm" : "running";
	});

	const [creds, setCreds] = useState<Credentials | null>(existingCreds);
	const [appName, setAppName] = useState(initialName ?? "");
	const [nameInput, setNameInput] = useState("");
	const [confirmInput, setConfirmInput] = useState("");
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
					const pixel = template
						? `CreateAppFromTemplate(project=["${appName}"], projectTemplate=["${template}"], global=["false"])`
						: `CreateProject(project=["${appName}"], portal=[true], projectType=["CODE"])`;
					const { pixelReturn } =
						await insight.current.actions.run<
							[{ project_id: string }]
						>(pixel);
					const appId = pixelReturn[0]?.output?.project_id;
					if (!appId)
						throw new Error("Server did not return an app ID");
					ctx.appId = appId;
				},
			},
			...(!template
				? ([
						{
							title: "Saving index.html",
							run: async (ctx) => {
								const html = `<html><style>html {font-family: sans-serif; padding: 30px;}</style><h1>${appName}</h1><p>This is placeholder text for your new Application.</p><p>You can add new files and edit this text using the Code Editor.</p></html>`;
								await insight.current.actions.run(
									`SaveAsset(fileName=["version/assets/portals/index.html"], content=["<encode>${html}</encode>"], space=["${ctx.appId}"])`,
								);
							},
						},
						{
							title: "Committing index.html",
							run: async (ctx) => {
								await insight.current.actions.run(
									`CommitAsset(filePath=["version/assets/portals/index.html"], comment=["Initial scaffold"], space=["${ctx.appId}"])`,
								);
							},
						},
					] as Task[])
				: []),
			{
				title: "Pulling app files",
				run: async (ctx) => {
					const { pixelReturn } = await insight.current.actions.run<
						[string]
					>(`ExportProjectApp(project=["${ctx.appId}"])`);
					const fileKey = pixelReturn[0]?.output;
					if (!fileKey)
						throw new Error(
							"Server did not return a file to download",
						);

					const url = `${Env.MODULE}/api/engine/downloadFile?insightId=${insight.current.insightId}&fileKey=${encodeURIComponent(fileKey)}`;
					const headers: Record<string, string> = {};
					if (Env.ACCESS_KEY && Env.SECRET_KEY) {
						headers.authorization = `Basic ${btoa(`${Env.ACCESS_KEY}:${Env.SECRET_KEY}`)}`;
					}
					if (Env.HEADLESS && CSRF.cookie) {
						headers.cookie = CSRF.cookie;
					}

					const response = await fetch(url, { headers });
					if (!response.ok)
						throw new Error(
							`Download failed with status ${response.status}`,
						);

					const arrayBuffer = await response.arrayBuffer();
					const zip = new AdmZip(Buffer.from(arrayBuffer));

					// Extract only entries under the assets path, stripping
					// the prefix so files land directly in cwd (e.g.
					// "version/assets/portals/index.html" → "./index.html").
					const ASSETS_MARKER = "assets/";
					const cwd = process.cwd();
					for (const entry of zip.getEntries()) {
						const name = entry.entryName;
						const idx = name.indexOf(ASSETS_MARKER);
						if (idx === -1 || entry.isDirectory) continue;
						const relative = name.slice(idx + ASSETS_MARKER.length);
						if (!relative) continue;
						const dest = join(cwd, relative);
						mkdirSync(dirname(dest), { recursive: true });
						writeFileSync(dest, entry.getData());
					}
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
						if (!initialName) {
							setPhase("name");
						} else {
							setPhase(
								configExists(configPath)
									? "confirm"
									: "running",
							);
						}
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
							setPhase(
								configExists(configPath)
									? "confirm"
									: "running",
							);
						}}
					/>
				</Box>
			)}

			{phase === "confirm" && (
				<Box flexDirection="column" gap={1}>
					<Text bold color="yellow">
						Warning: this directory is not empty
					</Text>
					<Text>
						Running init will pull the app files from the server and
						overwrite existing files here.
					</Text>
					<Text dimColor>
						If you want to connect this directory to an existing app
						without overwriting anything, run{" "}
						<Text color="cyan">smss link</Text> instead.
					</Text>
					<TextInput
						label="Continue anyway? (y/N)"
						value={confirmInput}
						onChange={setConfirmInput}
						onSubmit={(v) => {
							if (v.trim().toLowerCase() === "y") {
								setPhase("running");
							} else {
								exit();
							}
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
