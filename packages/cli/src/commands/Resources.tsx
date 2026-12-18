import { Box, Text, useApp } from "ink";
import { useEffect, useState } from "react";
import { Insight } from "@semoss/sdk";
import { authenticate, resolveCredentials } from "../auth/store.js";

export type ResourceType =
	| "projects"
	| "models"
	| "databases"
	| "storage"
	| "vectors";

interface Row {
	id: string;
	name: string;
	type: string;
}

/** Builds the pixel and extracts rows for each resource type. */
function resourceConfig(rt: ResourceType): {
	label: string;
	pixel: string;
	parse: (output: unknown[]) => Row[];
} {
	const parseEngine = (output: unknown[]): Row[] =>
		output.map((item) => {
			const e = item as Record<string, unknown>;
			return {
				id: String(e.engine_id ?? ""),
				name: String(e.engine_display_name || e.engine_name || ""),
				type: String(e.engine_type ?? ""),
			};
		});

	switch (rt) {
		case "projects":
			return {
				label: "Projects",
				pixel: 'MyProjects(projectType=["CODE", "BLOCKS"], limit=[100], offset=[0])',
				parse: (output) =>
					(output as Record<string, unknown>[]).map((p) => ({
						id: String(p.project_id ?? ""),
						name: String(p.project_name ?? p.app_name ?? ""),
						type: String(p.project_type ?? p.app_type ?? ""),
					})),
			};
		case "models":
			return {
				label: "Models",
				pixel: 'MyEngines(engineTypes=["MODEL"], limit=[100], offset=[0])',
				parse: parseEngine,
			};
		case "databases":
			return {
				label: "Databases",
				pixel: 'MyEngines(engineTypes=["DATABASE"], limit=[100], offset=[0])',
				parse: parseEngine,
			};
		case "storage":
			return {
				label: "Storage",
				pixel: 'MyEngines(engineTypes=["STORAGE"], limit=[100], offset=[0])',
				parse: parseEngine,
			};
		case "vectors":
			return {
				label: "Vectors",
				pixel: 'MyEngines(engineTypes=["VECTOR"], limit=[100], offset=[0])',
				parse: parseEngine,
			};
	}
}

export function Resources({
	resourceType,
	profile = "default",
}: {
	resourceType: ResourceType;
	profile?: string;
}) {
	const { exit } = useApp();
	const creds = resolveCredentials(profile);
	const [rows, setRows] = useState<Row[] | null>(null);
	const [error, setError] = useState("");

	// biome-ignore lint/correctness/useExhaustiveDependencies: mount-only effect; CLI exits after listing
	useEffect(() => {
		if (!creds) {
			setError("Not logged in. Run smss login first.");
			setTimeout(() => exit(), 100);
			return;
		}

		const { pixel, parse } = resourceConfig(resourceType);

		(async () => {
			try {
				await authenticate(creds, profile);
				const originalWarn = console.warn;
				console.warn = () => undefined;
				const insight = new Insight();
				await insight.initialize({});
				console.warn = originalWarn;

				if (insight.error) throw insight.error;
				if (!insight.isAuthorized || !insight.isReady)
					throw new Error("Not authorized. Run smss login again.");

				const { pixelReturn } =
					await insight.actions.run<[unknown[]]>(pixel);
				const output = pixelReturn[0]?.output;
				setRows(Array.isArray(output) ? parse(output) : []);
			} catch (err) {
				process.exitCode = 1;
				setError(err instanceof Error ? err.message : String(err));
			} finally {
				setTimeout(() => exit(), 100);
			}
		})();
	}, []);

	const { label } = resourceConfig(resourceType);

	if (error) {
		return (
			<Box paddingY={1}>
				<Text color="red">✗ {error}</Text>
			</Box>
		);
	}

	if (rows === null) {
		return (
			<Box paddingY={1}>
				<Text color="cyan">⠙ Loading {label.toLowerCase()}…</Text>
			</Box>
		);
	}

	if (rows.length === 0) {
		return (
			<Box paddingY={1}>
				<Text dimColor>No {label.toLowerCase()} found.</Text>
			</Box>
		);
	}

	// Column widths — fit to content, capped for readability
	const nameW = Math.min(40, Math.max(16, ...rows.map((r) => r.name.length)));
	const idW = Math.min(36, Math.max(8, ...rows.map((r) => r.id.length)));

	return (
		<Box flexDirection="column" paddingY={1} gap={1}>
			<Text bold>
				{label} ({rows.length})
			</Text>
			{/* Header */}
			<Box gap={2}>
				<Text bold color="cyan" dimColor>
					{"Name".padEnd(nameW)}
				</Text>
				<Text bold color="cyan" dimColor>
					{"ID".padEnd(idW)}
				</Text>
				<Text bold color="cyan" dimColor>
					Type
				</Text>
			</Box>
			{/* Rows */}
			{rows.map((row) => (
				<Box key={row.id} gap={2}>
					<Text>{row.name.padEnd(nameW)}</Text>
					<Text dimColor>{row.id.padEnd(idW)}</Text>
					<Text dimColor>{row.type}</Text>
				</Box>
			))}
		</Box>
	);
}
