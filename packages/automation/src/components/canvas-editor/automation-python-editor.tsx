import {
	forwardRef,
	useCallback,
	useEffect,
	useImperativeHandle,
	useRef,
} from "react";
import {
	CodeEditor,
	type CodeEditorMonaco,
	DEFAULT_CODE_EDITOR_MENU_ITEMS,
} from "@semoss/ui/code-editor";
import type { monaco } from "@semoss/ui/monaco-loader";
import {
	type AutomationScopeEntry,
	getAutomationScopeExpression,
} from "../../domain/automation-inspector";
import "./automation-python-editor.css";

const SCOPE_REFERENCE_PATTERN = /scope\s*(?:\[\s*|\.get\(\s*)(["'])([^"']+)\1/g;

function entryDocumentation(entry: AutomationScopeEntry): string {
	const lines = [
		`**${entry.name}**`,
		`${entry.label} · ${entry.valueType ? `${entry.valueType} · ` : ""}${entry.availability}`,
		entry.description,
	];
	if (entry.defaultValue !== undefined) {
		lines.push(
			"Configured default:",
			"```json",
			JSON.stringify(entry.defaultValue, null, 2).replaceAll(
				"```",
				"\\`\\`\\`",
			),
			"```",
		);
	}
	return lines.join("\n\n");
}

function findScopeReference(
	line: string,
	column: number,
	entries: AutomationScopeEntry[],
): {
	entry: AutomationScopeEntry;
	startColumn: number;
	endColumn: number;
} | null {
	const candidates = entries.flatMap((entry) => [
		{
			entry,
			expression: getAutomationScopeExpression(entry, "required"),
		},
		{
			entry,
			expression: getAutomationScopeExpression(entry, "optional"),
		},
	]);
	candidates.sort(
		(left, right) => right.expression.length - left.expression.length,
	);

	for (const candidate of candidates) {
		let startIndex = line.indexOf(candidate.expression);
		while (startIndex >= 0) {
			const startColumn = startIndex + 1;
			const endColumn = startColumn + candidate.expression.length;
			if (column >= startColumn && column <= endColumn) {
				return { entry: candidate.entry, startColumn, endColumn };
			}
			startIndex = line.indexOf(candidate.expression, startIndex + 1);
		}
	}
	return null;
}

function quotedCompletionText(
	entry: AutomationScopeEntry,
	access: "required" | "optional",
	quote: string,
): string {
	const parts = entry.name.split(".");
	if (access === "required") {
		return parts.join(`${quote}][${quote}`);
	}
	return parts.join(`${quote}, {}).get(${quote}`);
}

interface AutomationPythonEditorProps {
	value: string;
	onChange: (value: string) => void;
	scopeEntries: AutomationScopeEntry[];
	readOnly?: boolean;
	fontSize?: number;
}

export interface AutomationPythonEditorHandle {
	insertText: (text: string) => void;
}

/** Python editor with automation-scope completion, provenance hovers, and key validation. */
export const AutomationPythonEditor = forwardRef<
	AutomationPythonEditorHandle,
	AutomationPythonEditorProps
>(function AutomationPythonEditor(
	{ value, onChange, scopeEntries, readOnly = false, fontSize },
	ref,
) {
	const entriesRef = useRef(scopeEntries);
	const editorRef = useRef<monaco.editor.IStandaloneCodeEditor | null>(null);
	const monacoRef = useRef<CodeEditorMonaco | null>(null);
	const providerDisposablesRef = useRef<monaco.IDisposable[]>([]);

	const updateMarkers = useCallback(() => {
		const editor = editorRef.current;
		const monacoApi = monacoRef.current;
		const model = editor?.getModel();
		if (!editor || !monacoApi || !model) return;

		const knownNames = new Set(
			entriesRef.current.map((entry) => entry.name),
		);
		const markers: monaco.editor.IMarkerData[] = [];
		for (
			let lineNumber = 1;
			lineNumber <= model.getLineCount();
			lineNumber++
		) {
			const line = model.getLineContent(lineNumber);
			SCOPE_REFERENCE_PATTERN.lastIndex = 0;
			for (const match of line.matchAll(SCOPE_REFERENCE_PATTERN)) {
				if (knownNames.has(match[2])) continue;
				const keyOffset = match[0].lastIndexOf(match[2]);
				const startColumn = match.index + keyOffset + 1;
				markers.push({
					severity: monacoApi.MarkerSeverity.Warning,
					message: `"${match[2]}" is not available from this node's upstream scope.`,
					startLineNumber: lineNumber,
					startColumn,
					endLineNumber: lineNumber,
					endColumn: startColumn + match[2].length,
				});
			}
		}
		monacoApi.editor.setModelMarkers(model, "automation-scope", markers);
	}, []);

	useEffect(() => {
		entriesRef.current = scopeEntries;
		updateMarkers();
	}, [scopeEntries, updateMarkers]);

	useEffect(
		() => () => {
			for (const disposable of providerDisposablesRef.current) {
				disposable.dispose();
			}
			providerDisposablesRef.current = [];
		},
		[],
	);

	useImperativeHandle(
		ref,
		() => ({
			insertText(text: string) {
				const editor = editorRef.current;
				const selection = editor?.getSelection();
				if (readOnly || !editor || !selection) return;
				editor.executeEdits("automation-scope-insert", [
					{
						range: selection,
						text,
						forceMoveMarkers: true,
					},
				]);
				editor.focus();
			},
		}),
		[readOnly],
	);

	const handleMount = useCallback(
		(
			editor: monaco.editor.IStandaloneCodeEditor,
			monacoApi: CodeEditorMonaco,
		) => {
			editorRef.current = editor;
			monacoRef.current = monacoApi;
			const model = editor.getModel();
			if (!model) return;

			for (const disposable of providerDisposablesRef.current) {
				disposable.dispose();
			}

			// Suggest/parameter-hint widgets are sized off the page body
			// rather than the editor, so a CSS max-width clamps them (see
			// automation-python-editor.css); expose the editor's own width
			// as a CSS variable for that clamp to use.
			const domNode = editor.getDomNode();
			const updateEditorWidthVar = () => {
				domNode?.style.setProperty(
					"--automation-editor-width",
					`${editor.getLayoutInfo().width}px`,
				);
			};
			updateEditorWidthVar();
			const layoutListener =
				editor.onDidLayoutChange(updateEditorWidthVar);

			const completionProvider =
				monacoApi.languages.registerCompletionItemProvider("python", {
					triggerCharacters: ["[", "(", '"', "'"],
					provideCompletionItems(candidateModel, position) {
						if (candidateModel !== model)
							return { suggestions: [] };
						const prefix = candidateModel.getValueInRange({
							startLineNumber: position.lineNumber,
							startColumn: 1,
							endLineNumber: position.lineNumber,
							endColumn: position.column,
						});
						const quoted = prefix.match(
							/scope\s*(\[|\.get\()\s*(["'])([^"']*)$/,
						);
						const unquoted = quoted
							? null
							: prefix.match(/scope\s*(\[|\.get\()\s*$/);
						if (!quoted && !unquoted) return { suggestions: [] };

						const typed = quoted?.[3] ?? "";
						// Our insertText already supplies the closing "]"/")",
						// so when the editor auto-closed the opening bracket
						// or paren, consume that auto-inserted closer instead
						// of leaving it behind as a duplicate.
						const closerChar = unquoted?.[1] === "[" ? "]" : ")";
						const hasAutoClosedCloser =
							!quoted &&
							candidateModel.getValueInRange({
								startLineNumber: position.lineNumber,
								startColumn: position.column,
								endLineNumber: position.lineNumber,
								endColumn: position.column + 1,
							}) === closerChar;
						const range = new monacoApi.Range(
							position.lineNumber,
							position.column - typed.length,
							position.lineNumber,
							position.column + (hasAutoClosedCloser ? 1 : 0),
						);
						return {
							suggestions: entriesRef.current.map((entry) => ({
								label: entry.name,
								kind: monacoApi.languages.CompletionItemKind
									.Variable,
								detail: `${entry.label} · ${entry.availability}`,
								documentation: {
									value: entryDocumentation(entry),
								},
								insertText: quoted
									? quotedCompletionText(
											entry,
											quoted[1] === "["
												? "required"
												: "optional",
											quoted[2],
										)
									: unquoted?.[1] === "["
										? getAutomationScopeExpression(
												entry,
												"required",
											).slice("scope[".length)
										: getAutomationScopeExpression(
												entry,
												"optional",
											).slice("scope.get(".length),
								range,
							})),
						};
					},
				});
			const hoverProvider = monacoApi.languages.registerHoverProvider(
				"python",
				{
					provideHover(candidateModel, position) {
						if (candidateModel !== model) return null;
						const line = candidateModel.getLineContent(
							position.lineNumber,
						);
						const reference = findScopeReference(
							line,
							position.column,
							entriesRef.current,
						);
						if (!reference) return null;
						return {
							range: new monacoApi.Range(
								position.lineNumber,
								reference.startColumn,
								position.lineNumber,
								reference.endColumn,
							),
							contents: [
								{ value: entryDocumentation(reference.entry) },
							],
						};
					},
				},
			);
			const contentListener =
				editor.onDidChangeModelContent(updateMarkers);
			providerDisposablesRef.current = [
				completionProvider,
				hoverProvider,
				contentListener,
				layoutListener,
			];
			updateMarkers();
		},
		[updateMarkers],
	);

	return (
		<CodeEditor
			className="h-full"
			frameClassName="h-full"
			menuItems={DEFAULT_CODE_EDITOR_MENU_ITEMS}
			language="python"
			code={value}
			onChange={(nextValue) => onChange(nextValue ?? "")}
			onMount={handleMount}
			disabled={readOnly}
			options={{
				automaticLayout: true,
				...(fontSize ? { fontSize } : {}),
				lineNumbers: "on",
				minimap: { enabled: false },
				folding: true,
				scrollBeyondLastLine: false,
				wordWrap: "on",
			}}
		/>
	);
});
