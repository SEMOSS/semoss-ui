import * as React from "react";
import {
	ContextMenu,
	ContextMenuContent,
	ContextMenuItem,
	ContextMenuSeparator,
	ContextMenuShortcut,
	ContextMenuTrigger,
} from "@/components/context-menu";
import { Kbd } from "@/components/kbd";
import { Spinner } from "@/components/spinner";
import { useTheme } from "@/components/theme-provider";
import { toast } from "@/components/toast";
import {
	type CodeEditorMenuItem,
	disableCommandPalette,
	registerCompletionProviders,
	registerMenuKeybindings,
	runCodeEditorMenuItem,
} from "@/lib/code-editor-menu";
import { CODE_THEME_NAME, readCodeEditorTheme } from "@/lib/code-theme";
import { tokenReader } from "@/lib/css-tokens";
import {
	type BeforeMount,
	LazyMonacoEditor,
	type monaco,
	type OnChange,
	type OnMount,
} from "@/lib/monaco-loader";
import { cn } from "@/lib/utils";

export type { CodeEditorMenuItem };

/** Props for `CodeEditor`: contents, language, and Monaco hooks (menu, completion, options). */
export interface CodeEditorProps {
	/** Classes for Monaco's own wrapper inside the frame. */
	className?: string;
	/** Classes for Monaco's frame wrapper inside the component. */
	frameClassName?: string;
	/** Editor contents (Monaco's `value`). */
	code: string;
	/** Renders the editor read-only (Monaco's `options.readOnly`). */
	disabled?: boolean;
	/** Fired on every content change (Monaco's `onChange` signature). */
	onChange?: OnChange;
	/** Monaco language id. */
	language?: string;
	/**
	 * Rendered as a `ContextMenu` on right-click, replacing Monaco's own. When
	 * omitted (or empty), no context menu is shown at all.
	 */
	menuItems?: CodeEditorMenuItem[];
	/**
	 * Registered via `monaco.languages.registerCompletionItemProvider()` for
	 * `language` on mount. Accepts one or more providers.
	 */
	completion?:
		| monaco.languages.CompletionItemProvider
		| monaco.languages.CompletionItemProvider[];
	/** Additional Monaco editor options merged on top of the defaults. */
	options?: monaco.editor.IStandaloneEditorConstructionOptions;
	/**
	 * Called once after the editor mounts, after the kit's own setup (font, menu keybindings,
	 * completion). Use it to reach the editor instance and the Monaco namespace.
	 */
	onMount?: (
		editor: monaco.editor.IStandaloneCodeEditor,
		monaco: CodeEditorMonaco,
	) => void;
	/**
	 * Called before the editor is created, after the kit defines its theme, so hosts can register
	 * custom languages, tokenizers, or extra themes on the Monaco namespace.
	 */
	beforeMount?: (monaco: CodeEditorMonaco) => void;
	/**
	 * Called with Monaco's validation markers (errors and warnings) whenever they change for the
	 * model.
	 */
	onValidate?: (markers: monaco.editor.IMarker[]) => void;
}

/** What Cut/Copy act on: the selection, or the whole line (newline included)
 *  when there is no selection — the way an editor is expected to behave. */
const getCopyRange = (
	editor: monaco.editor.IStandaloneCodeEditor,
): monaco.IRange | null => {
	const model = editor.getModel();
	const selection = editor.getSelection();
	if (!model || !selection) {
		return null;
	}
	if (!selection.isEmpty()) {
		return selection;
	}

	const line = selection.startLineNumber;
	const isLastLine = line >= model.getLineCount();
	return {
		startLineNumber: line,
		startColumn: 1,
		endLineNumber: isLastLine ? line : line + 1,
		endColumn: isLastLine ? model.getLineMaxColumn(line) : 1,
	};
};

const copySelection = (
	editor: monaco.editor.IStandaloneCodeEditor,
	cut: boolean,
) => {
	const model = editor.getModel();
	const range = getCopyRange(editor);
	if (!model || !range) {
		return;
	}

	const text = model.getValueInRange(range);
	if (!text) {
		return;
	}

	navigator.clipboard
		.writeText(text)
		.then(() => {
			if (cut) {
				editor.executeEdits("code-editor-menu", [{ range, text: "" }]);
			}
		})
		.catch(() => {
			toast.add({
				type: "error",
				title: "The browser blocked clipboard access",
			});
		});
};

const pasteFromClipboard = (editor: monaco.editor.IStandaloneCodeEditor) => {
	navigator.clipboard
		.readText()
		.then((text) => {
			if (text) {
				editor.trigger("code-editor-menu", "paste", { text });
			}
		})
		.catch(() => {
			// e.g. Firefox does not expose clipboard reads to the page at all
			toast.add({
				type: "error",
				title: "The browser blocked clipboard access — use Ctrl/Cmd+V",
			});
		});
};

/** Undo/Redo/Cut/Copy/Paste/Find/Replace — pass this (or spread it) as `menuItems`. */
export const DEFAULT_CODE_EDITOR_MENU_ITEMS: CodeEditorMenuItem[] = [
	{
		id: "find",
		label: "Find",
		onSelect: (editor) => editor.getAction("actions.find")?.run(),
	},
	{
		id: "replace",
		label: "Replace",
		separator: true,
		onSelect: (editor) =>
			editor.getAction("editor.action.startFindReplaceAction")?.run(),
	},
	{
		id: "undo",
		label: "Undo",
		onSelect: (editor) => editor.trigger("code-editor-menu", "undo", null),
	},
	{
		id: "redo",
		label: "Redo",
		separator: true,
		onSelect: (editor) => editor.trigger("code-editor-menu", "redo", null),
	},
	{
		id: "cut",
		label: "Cut",
		onSelect: (editor) => copySelection(editor, true),
	},
	{
		id: "copy",
		label: "Copy",
		onSelect: (editor) => copySelection(editor, false),
	},
	{
		id: "paste",
		label: "Paste",
		onSelect: pasteFromClipboard,
	},
];

/** The Monaco namespace handed to `beforeMount`. */
type MonacoApi = Parameters<BeforeMount>[0];

/** The Monaco namespace passed to `beforeMount` and `onMount`, for typing host callbacks. */
export type CodeEditorMonaco = MonacoApi;

/**
 * Defines (or redefines) the shared Monaco theme from the tokens at `element` and makes it
 * current. Monaco keeps one theme for the page, so every editor follows the latest call.
 */
function applyCodeEditorTheme(
	monacoInstance: MonacoApi,
	element: HTMLElement | null,
	dark: boolean,
) {
	monacoInstance.editor.defineTheme(
		CODE_THEME_NAME,
		readCodeEditorTheme(element ?? document.documentElement, dark),
	);
	monacoInstance.editor.setTheme(CODE_THEME_NAME);
}

/** The board's 12/20 mono with a 6px inset; callers' `options` still win. */
const CODE_EDITOR_TYPE_OPTIONS = {
	fontSize: 12,
	lineHeight: 20,
	padding: { top: 6, bottom: 6 },
};

/**
 * Theme wiring shared by `CodeEditor` and `CodeDiffEditor`: a ref for the frame the tokens are
 * read at, the `beforeMount` that defines the SEMOSS theme before the first paint, the theme
 * name to pass to Monaco, and the kit's mono face (`--font-mono`) for `fontFamily`. The theme is
 * redefined whenever the app switches between light and dark. `hostBeforeMount` runs after the
 * theme is defined, so hosts can register languages on the same Monaco instance.
 */
function useCodeEditorTheme(hostBeforeMount?: (monaco: MonacoApi) => void) {
	const { resolvedTheme } = useTheme();
	const dark = resolvedTheme === "dark";
	const frameRef = React.useRef<HTMLDivElement>(null);
	const monacoRef = React.useRef<MonacoApi | null>(null);

	React.useEffect(() => {
		const monacoInstance = monacoRef.current;
		if (!monacoInstance) {
			return;
		}
		// ThemeProvider flips the theme class in its own effect, which runs after this one,
		// so read the tokens a frame later.
		const frame = window.requestAnimationFrame(() =>
			applyCodeEditorTheme(monacoInstance, frameRef.current, dark),
		);
		return () => window.cancelAnimationFrame(frame);
	}, [dark]);

	const beforeMount: BeforeMount = (monacoInstance) => {
		monacoRef.current = monacoInstance;
		applyCodeEditorTheme(monacoInstance, frameRef.current, dark);
		hostBeforeMount?.(monacoInstance);
	};

	const readMonoFont = () =>
		tokenReader(frameRef.current ?? document.documentElement)(
			"font-mono",
		) || undefined;

	return { frameRef, beforeMount, theme: CODE_THEME_NAME, readMonoFont };
}

/**
 * The editor frame shared with `CodeDiffEditor`: an opaque `background` panel, `rounded-xl` with a
 * `border`, so the backdrop never shows through Monaco. Monaco's suggest widget takes the popover radius,
 * lift, and blur.
 */
const CODE_EDITOR_FRAME_CLASS =
	"size-full overflow-hidden rounded-xl border border-border bg-background [&_.suggest-widget]:overflow-hidden [&_.suggest-widget]:rounded-2xl! [&_.suggest-widget]:shadow-md [&_.suggest-widget]:backdrop-blur-lg [&_.suggest-widget]:backdrop-saturate-140";

/**
 * Standardized, lazy-loaded Monaco code editor on the board's opaque `background` frame
 * (`rounded-xl`, `border`), with the SEMOSS syntax theme read from the tokens so it matches
 * `CodeBlock` and follows light and dark. With no `menuItems` the right-click menu is off. For
 * a side-by-side diff view, use `CodeDiffEditor` instead.
 */
export const CodeEditor = React.forwardRef<
	monaco.editor.IStandaloneCodeEditor,
	CodeEditorProps
>(
	(
		{
			className,
			frameClassName,
			code,
			disabled = false,
			onChange,
			language = "plaintext",
			menuItems,
			completion,
			options,
			onMount: hostOnMount,
			beforeMount: hostBeforeMount,
			onValidate,
		},
		ref,
	) => {
		const { frameRef, beforeMount, theme, readMonoFont } =
			useCodeEditorTheme(hostBeforeMount);
		const editorRef =
			React.useRef<monaco.editor.IStandaloneCodeEditor | null>(null);
		const editorOptions = {
			automaticLayout: true,
			scrollBeyondLastLine: false,
			contextmenu: false,
			...CODE_EDITOR_TYPE_OPTIONS,
			...(options ?? {}),
			readOnly: disabled || options?.readOnly === true,
		};
		const menuItemsRef = React.useRef(menuItems);
		menuItemsRef.current = menuItems;

		// completion is registered once, on mount, rather than kept in sync with
		// a dependency array — matches how @monaco-editor/react itself treats
		// `onMount` (invoked once when the editor is created).
		const onMount: OnMount = (editor, monacoInstance) => {
			editorRef.current = editor;
			if (typeof ref === "function") {
				ref(editor);
			} else if (ref) {
				ref.current = editor;
			}

			const fontFamily = options?.fontFamily ?? readMonoFont();
			if (fontFamily) {
				editor.updateOptions({ fontFamily });
			}

			disableCommandPalette(editor, monacoInstance);

			const disposables = [
				...registerCompletionProviders(
					monacoInstance,
					language,
					completion,
				),
				...registerMenuKeybindings(
					editor,
					monacoInstance,
					menuItems,
					menuItemsRef,
					"code-editor-menu",
				),
			];

			editor.onDidDispose(() => {
				for (const disposable of disposables) {
					disposable.dispose();
				}
			});

			hostOnMount?.(editor, monacoInstance);
		};

		return (
			<React.Suspense
				fallback={
					<div
						data-slot="code-editor-loading"
						className={cn(
							CODE_EDITOR_FRAME_CLASS,
							"text-muted-foreground flex items-center justify-center",
							frameClassName,
						)}
					>
						<Spinner />
					</div>
				}
			>
				<ContextMenu disabled={!menuItems || menuItems.length === 0}>
					{/* Opaque frame: Monaco never sits on a translucent surface. */}
					<ContextMenuTrigger
						ref={frameRef}
						data-slot="code-editor"
						className={cn(CODE_EDITOR_FRAME_CLASS, frameClassName)}
					>
						<LazyMonacoEditor
							className={className}
							language={language}
							theme={theme}
							value={code}
							options={editorOptions}
							beforeMount={beforeMount}
							onChange={onChange}
							onMount={onMount}
							onValidate={onValidate}
						/>
					</ContextMenuTrigger>
					<ContextMenuContent className="min-w-48">
						{menuItems?.map((item) => (
							<React.Fragment key={item.id}>
								<ContextMenuItem
									disabled={item.disabled}
									onClick={() =>
										runCodeEditorMenuItem(editorRef, item)
									}
								>
									{item.label}
									{item.shortcut && (
										<ContextMenuShortcut>
											<Kbd className="tracking-normal">
												{item.shortcut}
											</Kbd>
										</ContextMenuShortcut>
									)}
								</ContextMenuItem>
								{item.separator && <ContextMenuSeparator />}
							</React.Fragment>
						))}
					</ContextMenuContent>
				</ContextMenu>
			</React.Suspense>
		);
	},
);
CodeEditor.displayName = "CodeEditor";

export {
	CODE_EDITOR_FRAME_CLASS,
	CODE_EDITOR_TYPE_OPTIONS,
	readCodeEditorTheme,
	useCodeEditorTheme,
};
