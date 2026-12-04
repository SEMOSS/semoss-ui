import AdmZip from "adm-zip";
import { glob } from "glob";
import { Box, Text, useApp } from "ink";
import { useEffect, useMemo, useRef, useState } from "react";
import { File } from "node:buffer";
import { execSync } from "node:child_process";
import { existsSync, statSync } from "node:fs";
import { dirname, join } from "node:path";
import { Env, Insight, upload } from "@semoss/sdk";
import { resolveCredentials } from "../auth/store.js";
import { type Task, TaskList } from "../components/TaskList.js";
import { loadConfig } from "../config.js";

export function Deploy({
	profile = "default",
	config: configPath = "smss.json",
	dryRun = false,
}: {
	profile?: string;
	config?: string;
	dryRun?: boolean;
}) {
	const { exit } = useApp();

	const creds = useMemo(() => resolveCredentials(profile), [profile]);
	const smssConfig = useMemo(() => loadConfig(configPath), [configPath]);
	const appId = process.env.SEMOSS_APP ?? smssConfig?.app;

	const preflight = !creds
		? "Not logged in. Run smss login or set SEMOSS_MODULE / SEMOSS_ACCESS_KEY / SEMOSS_SECRET_KEY."
		: !appId
			? `No app ID found in ${configPath}. Run smss init first, or set SEMOSS_APP.`
			: null;

	const [phase, setPhase] = useState<"running" | "done" | "error">(
		preflight ? "error" : "running",
	);
	const [errorMsg, setErrorMsg] = useState(preflight ?? "");
	const insight = useRef(new Insight());

	useEffect(() => {
		if (preflight) {
			exit(new Error(preflight));
		}
	}, [exit, preflight]);

	const ignore = [
		"node_modules/**",
		".git/**",
		"dist/**",
		"*.local",
		...(smssConfig?.deploy?.ignore ?? []),
	];

	// biome-ignore lint/correctness/useExhaustiveDependencies: tasks are fixed at mount; CLI exits after deploy
	const tasks = useMemo((): Task[] => {
		if (preflight) return [];
		return [
			{
				title: "Connecting to server",
				run: async () => {
					Env.update({
						MODULE: creds?.module,
						ACCESS_KEY: creds?.accessKey,
						SECRET_KEY: creds?.secretKey,
						HEADLESS: true,
					});
					await insight.current.initialize({});
					if (insight.current.error) throw insight.current.error;
					if (
						!insight.current.isAuthorized ||
						!insight.current.isReady
					) {
						throw new Error("Not authorized — run smss login");
					}
				},
			},
			{
				title: "Building client",
				run: async () => {
					const clientPkg = join(
						process.cwd(),
						"client",
						"package.json",
					);
					if (!existsSync(clientPkg)) return;
					try {
						execSync("pnpm run build", {
							cwd: join(process.cwd(), "client"),
							stdio: "pipe",
						});
					} catch (err: unknown) {
						const msg =
							err instanceof Error ? err.message : String(err);
						throw new Error(`Client build failed: ${msg}`);
					}
				},
			},
			{
				title: "Zipping project files",
				run: async (ctx) => {
					const paths = await glob("**/*", { ignore, dot: true });
					const zip = new AdmZip();
					let fileCount = 0;

					await Promise.all(
						paths.map(
							(p) =>
								new Promise<void>((resolve) => {
									try {
										const stats = statSync(p);
										if (!stats.isDirectory()) {
											const dir = dirname(p);
											zip.addLocalFile(
												p,
												dir === "." ? "" : dir,
											);
											fileCount++;
										}
									} catch {
										// skip unreadable files
									}
									resolve();
								}),
						),
					);

					ctx.zipBuffer = await zip.toBufferPromise();
					ctx.fileCount = fileCount;
				},
			},
			{
				title: dryRun
					? "Dry run — skipping clear"
					: "Clearing existing assets",
				run: async () => {
					if (dryRun) return;
					await insight.current.actions.run(
						`DeleteAppAssets(project="${appId}")`,
					);
				},
			},
			{
				title: dryRun
					? "Dry run — skipping upload"
					: "Uploading and publishing",
				run: async (ctx) => {
					if (dryRun) {
						const buf = ctx.zipBuffer as Uint8Array;
						const kb = Math.round(buf.length / 1024);
						console.log(
							`\nDry run: would upload ${ctx.fileCount} files (${kb} KB) to app ${appId}`,
						);
						return;
					}

					const file = new File(
						[ctx.zipBuffer as Uint8Array],
						"deploy.zip",
					);
					const [uploaded] = await upload(
						file,
						insight.current.insightId,
						appId ?? "",
						"version/assets",
					);

					await insight.current.actions.run(
						`UnzipFile(filePath=["${uploaded.fileName}"], space=["${appId}"])`,
					);
					await insight.current.actions.run(
						`DeleteAsset(filePath=["version/assets/${uploaded.fileName}"], space=["${appId}"])`,
					);
					await insight.current.actions.run(
						`ReloadInsightClasses(project='${appId}', release=true)`,
					);
					await insight.current.actions.run(
						`PublishProject(project='${appId}', release=true)`,
					);
				},
			},
		];
	}, []);

	function handleDone(err?: Error) {
		if (err) {
			setErrorMsg(err.message);
			setPhase("error");
		} else {
			setPhase("done");
		}
		setTimeout(() => exit(err), 300);
	}

	if (phase === "error") {
		return (
			<Box paddingY={1}>
				<Text color="red">✗ {errorMsg}</Text>
			</Box>
		);
	}

	if (phase === "done") {
		return (
			<Box paddingY={1}>
				<Text color="green">
					✓{" "}
					{dryRun
						? "Dry run complete"
						: `Deployed successfully to app ${appId}`}
				</Text>
			</Box>
		);
	}

	return (
		<Box flexDirection="column" paddingY={1}>
			<Text bold>
				{dryRun ? "Deploying (dry run)" : "Deploying"} → {appId}
			</Text>
			<TaskList tasks={tasks} onDone={handleDone} />
		</Box>
	);
}
