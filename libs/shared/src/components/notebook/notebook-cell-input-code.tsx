import type { OnMount } from "@monaco-editor/react";
import type * as monaco from "monaco-editor";
import { Suspense, useEffect, useRef, useState } from "react";
import { useCodeEditorTheme } from "@semoss/ui/code-editor";
import { MonacoEditor } from "../monaco";

// Monaco needs an explicit height. A notebook code cell should grow with its
// content (up to a cap, after which it scrolls internally) instead of sitting at
// a fixed size — mirrors the renderer's auto-sizing code cells.
const LINE_HEIGHT = 19;
const MIN_VISIBLE_LINES = 2;
const MAX_VISIBLE_LINES = 25;
const VERTICAL_PADDING = 16; // top (8) + bottom (8)
const MIN_HEIGHT = LINE_HEIGHT * MIN_VISIBLE_LINES + VERTICAL_PADDING;
const MAX_HEIGHT = LINE_HEIGHT * MAX_VISIBLE_LINES + VERTICAL_PADDING;

/** Editable, syntax-highlighted Monaco source editor used by code cells (and by
 *  markdown cells while editing). */
export const NotebookCellInputCode: React.FC<{
	value: string;
	onChange: (value: string) => void;
	language?: string;
	onRunInPlace?: () => void;
	onRunAndAdvance?: () => void;
	/** Render the editor read-only; run keybindings still fire. */
	readOnly?: boolean;
}> = ({
	value,
	onChange,
	language = "python",
	onRunInPlace,
	onRunAndAdvance,
	readOnly = false,
}) => {
	// the one SEMOSS code theme, built from the design tokens at the frame element
	const { frameRef, beforeMount, theme } = useCodeEditorTheme();
	const [height, setHeight] = useState(MIN_HEIGHT);

	// Stable refs so the one-time addCommand closures always call the latest handlers.
	const onRunInPlaceRef = useRef(onRunInPlace);
	const onRunAndAdvanceRef = useRef(onRunAndAdvance);
	useEffect(() => {
		onRunInPlaceRef.current = onRunInPlace;
		onRunAndAdvanceRef.current = onRunAndAdvance;
	}, [onRunInPlace, onRunAndAdvance]);

	// Clamp the editor height to its content so short cells stay compact and
	// long cells scroll internally instead of stretching the whole notebook.
	const syncHeight = (editor: monaco.editor.IStandaloneCodeEditor) => {
		const nextHeight = Math.min(
			Math.max(editor.getContentHeight(), MIN_HEIGHT),
			MAX_HEIGHT,
		);
		setHeight((prevHeight) =>
			prevHeight === nextHeight ? prevHeight : nextHeight,
		);
	};

	const handleMount: OnMount = (editor, monacoInstance) => {
		syncHeight(editor);
		editor.onDidContentSizeChange(() => syncHeight(editor));
		editor.onKeyDown((event) => {
			if (
				(event.ctrlKey || event.metaKey) &&
				!event.shiftKey &&
				event.keyCode === monacoInstance.KeyCode.Enter
			) {
				// run in place
				event.preventDefault();
				event.stopPropagation();
				onRunInPlaceRef.current?.();
			} else if (
				event.shiftKey &&
				!event.ctrlKey &&
				!event.metaKey &&
				event.keyCode === monacoInstance.KeyCode.Enter
			) {
				// run and advance
				event.preventDefault();
				event.stopPropagation();
				onRunAndAdvanceRef.current?.();
			}
		});
	};

	return (
		<div ref={frameRef} data-slot="code-editor">
			<Suspense
				fallback={
					<pre className="text-foreground overflow-x-auto p-3 font-mono text-xs whitespace-pre-wrap">
						{value}
					</pre>
				}
			>
				<MonacoEditor
					width="100%"
					height={height}
					language={language}
					theme={theme}
					value={value}
					options={{
						readOnly,
						// Suppress Monaco's own right-click menu so the notebook cell
						// context menu shows across the whole cell instead.
						contextmenu: false,
						scrollbar: {
							alwaysConsumeMouseWheel: false,
							horizontal: "hidden",
						},
						lineNumbers: "on",
						lineNumbersMinChars: 2,
						minimap: { enabled: false },
						automaticLayout: true,
						scrollBeyondLastLine: false,
						lineHeight: LINE_HEIGHT,
						overviewRulerBorder: false,
						wordWrap: "on",
						folding: false,
						glyphMargin: false,
						padding: { top: 8, bottom: 8 },
					}}
					onChange={(next) => onChange(next ?? "")}
					beforeMount={beforeMount}
					onMount={handleMount}
				/>
			</Suspense>
		</div>
	);
};
