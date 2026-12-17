import { Suspense, useRef } from "react";
import { MonacoEditor, type OnMount } from "@semoss/shared";
import { Spinner, useTheme } from "@semoss/ui/next";
import { useFileBuffer } from "../../hooks/use-file-buffer";
import { useFilePanel } from "../../hooks/use-file-panel";
import { useFileViewControls } from "../../hooks/use-file-view-controls";
import type { FileViewProps } from "../../types/file-view.types";

const SCHEMA_URI = "semoss://schemas/smss.json";

const TEXT = { type: "string" };

/**
 * What an `smss.json` holds. It is JSONC, and the server keeps keys it does not
 * read (such as `environments`), so comments and other keys are allowed.
 */
const SCHEMA = {
	type: "object",
	allowComments: true,
	properties: {
		name: TEXT,
		description: TEXT,
		dependencies: {
			type: "object",
			additionalProperties: {
				anyOf: [
					TEXT,
					{
						type: "object",
						required: ["id"],
						properties: { id: TEXT, description: TEXT },
					},
				],
			},
		},
		metadata: {
			type: "object",
			additionalProperties: {
				anyOf: [TEXT, { type: "array", items: TEXT }],
			},
		},
	},
};

/** The models the smss.json editors show; the schema reaches them alone. */
const models = new Set<string>();

/**
 * Edit a project's or an engine's `smss.json`, checked against its schema as
 * it is typed. Monaco's JSON schemas are global, so the schema matches the
 * models of the editors open now. `@semoss/shared`'s editor is used for the
 * Monaco instance, which `@semoss/ui`'s code editor keeps to itself.
 */
export const FileSmssJsonView = ({
	config,
	rename,
	onControls,
}: FileViewProps) => {
	const { resolvedTheme } = useTheme();
	const panel = useFilePanel(config);
	const buffer = useFileBuffer({ panel, name: config.name, rename });
	const canSave = !panel.readOnly && panel.read.status === "SUCCESS";
	const isBusy = panel.isBusy || panel.access.status === "loading";
	// what ⌘S does now, as the editor binds it once
	const saveRef = useRef<(() => void) | null>(null);
	saveRef.current = canSave && !isBusy ? () => void buffer.save() : null;

	useFileViewControls(onControls, {
		canDownload: panel.access.status === "ready",
		download: panel.download,
		canSave,
		isBusy,
		isDirty: buffer.isDirty,
		canRefresh: panel.access.status === "ready",
		refresh: panel.read.refresh,
		save: buffer.save,
	});

	const handleMount: OnMount = (editor, monaco) => {
		editor.addCommand(monaco.KeyMod.CtrlCmd | monaco.KeyCode.KeyS, () =>
			saveRef.current?.(),
		);

		const model = editor.getModel()?.uri.toString(true);
		if (!model) return;
		const { jsonDefaults } = monaco.languages.json;
		const apply = () => {
			const { schemas = [], ...options } =
				jsonDefaults.diagnosticsOptions;
			jsonDefaults.setDiagnosticsOptions({
				...options,
				validate: true,
				schemas: [
					...schemas.filter((entry) => entry.uri !== SCHEMA_URI),
					{ uri: SCHEMA_URI, fileMatch: [...models], schema: SCHEMA },
				],
			});
		};
		models.add(model);
		apply();
		editor.onDidDispose(() => {
			models.delete(model);
			apply();
		});
	};

	if (panel.gate) return panel.gate;
	if (panel.readGate) return panel.readGate;

	return (
		<Suspense
			fallback={
				<div className="flex size-full items-center justify-center">
					<Spinner />
				</div>
			}
		>
			<MonacoEditor
				height="100%"
				language="json"
				theme={resolvedTheme === "dark" ? "vs-dark" : "light"}
				value={buffer.content}
				options={{
					automaticLayout: true,
					scrollBeyondLastLine: false,
					readOnly: panel.readOnly,
				}}
				onChange={(value) => buffer.setContent(value ?? "")}
				onMount={handleMount}
			/>
		</Suspense>
	);
};
