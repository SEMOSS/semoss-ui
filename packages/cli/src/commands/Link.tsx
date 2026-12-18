import { Box, Text, useApp } from "ink";
import { useEffect, useState } from "react";
import { Insight } from "@semoss/sdk";
import { authenticate, resolveCredentials } from "../auth/store.js";
import { loadConfig, saveConfig } from "../config.js";

type Phase = "connecting" | "done" | "error";

export function Link({
	projectId,
	profile = "default",
	config: configPath = "smss.json",
	force = false,
}: {
	/** The existing SEMOSS project ID to link to. */
	projectId: string;
	profile?: string;
	config?: string;
	/** Overwrite an existing smss.json without prompting. */
	force?: boolean;
}) {
	const { exit } = useApp();
	const creds = resolveCredentials(profile);
	const existing = loadConfig(configPath);

	const preflight = !creds
		? "Not logged in. Run smss login first."
		: !projectId
			? "No project ID provided. Usage: smss link <project-id>"
			: existing && !force
				? `${configPath} already exists (linked to "${existing.name}" / ${existing.app}).\nRun with --force to overwrite.`
				: null;

	const [phase, setPhase] = useState<Phase>(
		preflight ? "error" : "connecting",
	);
	const [errorMsg, setErrorMsg] = useState(preflight ?? "");
	const [projectName, setProjectName] = useState("");

	// biome-ignore lint/correctness/useExhaustiveDependencies: mount-only effect; CLI exits after link
	useEffect(() => {
		if (preflight) {
			setTimeout(() => exit(), 100);
			return;
		}

		(async () => {
			try {
				if (!creds) throw new Error("Run smss login first.");
				await authenticate(creds, profile);
				const originalWarn = console.warn;
				console.warn = () => undefined;
				const insight = new Insight();
				await insight.initialize({});
				console.warn = originalWarn;

				if (insight.error) throw insight.error;
				if (!insight.isAuthorized || !insight.isReady)
					throw new Error("Not authorized. Run smss login again.");

				// Look up the project by ID to confirm it exists and get its name
				const { pixelReturn } = await insight.actions.run<
					[
						Array<{
							project_id: string;
							project_name?: string;
							app_name?: string;
						}>,
					]
				>(
					`MyProjects(projectId=["${projectId}"], limit=[1], offset=[0])`,
				);

				const project = pixelReturn[0]?.output?.[0];
				const name =
					project?.project_name ?? project?.app_name ?? projectId;

				saveConfig(
					{
						name,
						app: projectId,
						deploy: {
							ignore: ["node_modules/**", "dist/**", "*.local"],
						},
					},
					configPath,
				);

				setProjectName(name);
				setPhase("done");
			} catch (err) {
				process.exitCode = 1;
				const msg = err instanceof Error ? err.message : String(err);
				setErrorMsg(msg);
				setPhase("error");
			} finally {
				setTimeout(() => exit(), 100);
			}
		})();
	}, []);

	if (phase === "connecting") {
		return (
			<Box paddingY={1}>
				<Text color="cyan">⠙ Connecting and verifying project…</Text>
			</Box>
		);
	}

	if (phase === "error") {
		return (
			<Box paddingY={1}>
				<Text color="red">✗ {errorMsg}</Text>
			</Box>
		);
	}

	return (
		<Box flexDirection="column" paddingY={1} gap={1}>
			<Text color="green">✓ Linked to "{projectName}"</Text>
			<Text dimColor>
				{configPath} written — run smss deploy to push changes.
			</Text>
		</Box>
	);
}
