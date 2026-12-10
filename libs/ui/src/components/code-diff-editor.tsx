import * as React from "react";
import {
	CODE_EDITOR_FRAME_CLASS,
	CODE_EDITOR_TYPE_OPTIONS,
	type CodeEditorMonaco,
	useCodeEditorTheme,
} from "@/components/code-editor";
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
import {
	type CodeEditorMenuItem,
	disableCommandPalette,
	registerCompletionProviders,
	registerMenuKeybindings,
	runCodeEditorMenuItem,
} from "@/lib/code-editor-menu";
import {
	type DiffOnMount,
	LazyMonacoDiffEditor,
	type monaco,
} from "@/lib/monaco-loader";
import { cn } from "@/lib/utils";

/** Props for `CodeDiffEditor`: both sides, language, and Monaco hooks for the modified side. */
export interface CodeDiffEditorProps {
	/** Classes for Monaco's own wrapper inside the frame. */
	className?: string;
	/** Left/reference side (Monaco's `original`). */
	original: string;
	/** Right/editable side (Monaco's `modified`). */
	modified: string;
	/** Renders the modified side read-only (Monaco's `options.readOnly`). */
	disabled?: boolean;
	/**
	 * Fired when the modified side's content changes. `@monaco-editor/react`'s
	 * `DiffEditor` has no native `onChange` prop, so this is wired manually via
	 * the modified editor's `onDidChangeModelContent`.
	 */
	onChange?: (
		value: string | undefined,
		event: monaco.editor.IModelContentChangedEvent,
	) => void;
	/** Monaco language id, shared by both sides. */
	language?: string;
	/**
	 * Rendered as a `ContextMenu` on the modified editor's right-click,
	 * replacing Monaco's own. When omitted (or empty), no context menu is
	 * shown at all. The original side is the read-only reference and isn't
	 * actionable.
	 */
	menuItems?: CodeEditorMenuItem[];
	/**
	 * Registered via `monaco.languages.registerCompletionItemProvider()` for
	 * `language` on mount. Applies to both sides since they share a language.
	 */
	completion?:
		| monaco.languages.CompletionItemProvider
		| monaco.languages.CompletionItemProvider[];
	/** Additional Monaco diff-editor options merged on top of the defaults. */
	options?: monaco.editor.IDiffEditorConstructionOptions;
	/**
	 * Called once after the diff editor mounts, after the kit's own setup. Use it to reach the
	 * editor instance and the Monaco namespace.
	 */
	onMount?: (
		editor: monaco.editor.IStandaloneDiffEditor,
		monaco: CodeEditorMonaco,
	) => void;
	/**
	 * Called before the editor is created, after the kit defines its theme, so hosts can register
	 * custom languages on the Monaco namespace.
	 */
	beforeMount?: (monaco: CodeEditorMonaco) => void;
}

const DEFAULT_CODE_DIFF_EDITOR_OPTIONS: monaco.editor.IDiffEditorConstructionOptions =
	{
		automaticLayout: true,
		scrollBeyondLastLine: false,
		renderSideBySide: true,
		...CODE_EDITOR_TYPE_OPTIONS,
		// off so the right-click reaches our ContextMenu instead of Monaco's own
		contextmenu: false,
	};

/**
 * Standardized, lazy-loaded Monaco diff editor on the same frame and SEMOSS theme as
 * `CodeEditor`: side by side by default (`options.renderSideBySide: false` for inline), added
 * lines on `success/10`, removed on `destructive/10`, changed text at 20%, gaps hatched. The
 * original side is read-only; `disabled` makes the modified side read-only too. For a single
 * editor, use `CodeEditor`.
 */
export const CodeDiffEditor = React.forwardRef<
	monaco.editor.IStandaloneDiffEditor,
	CodeDiffEditorProps
>(
	(
		{
			className,
			original,
			modified,
			disabled = false,
			onChange,
			language = "plaintext",
			menuItems,
			completion,
			options,
			onMount: hostOnMount,
			beforeMount: hostBeforeMount,
		},
		ref,
	) => {
		const { frameRef, beforeMount, theme, readMonoFont } =
			useCodeEditorTheme(hostBeforeMount);
		const modifiedEditorRef =
			React.useRef<monaco.editor.IStandaloneCodeEditor | null>(null);
		const menuItemsRef = React.useRef(menuItems);
		menuItemsRef.current = menuItems;

		const editorOptions = {
			...DEFAULT_CODE_DIFF_EDITOR_OPTIONS,
			...(options ?? {}),
			readOnly: disabled || options?.readOnly === true,
		};

		const handleMount: DiffOnMount = (editor, monacoInstance) => {
			if (typeof ref === "function") {
				ref(editor);
			} else if (ref) {
				ref.current = editor;
			}

			const modifiedEditor = editor.getModifiedEditor();
			modifiedEditorRef.current = modifiedEditor;

			const fontFamily = options?.fontFamily ?? readMonoFont();
			if (fontFamily) {
				editor.updateOptions({ fontFamily });
			}

			disableCommandPalette(modifiedEditor, monacoInstance);
			disableCommandPalette(editor.getOriginalEditor(), monacoInstance);

			const disposables = registerCompletionProviders(
				monacoInstance,
				language,
				completion,
			);

			if (onChange) {
				disposables.push(
					modifiedEditor.onDidChangeModelContent((event) => {
						onChange(modifiedEditor.getValue(), event);
					}),
				);
			}

			disposables.push(
				...registerMenuKeybindings(
					modifiedEditor,
					monacoInstance,
					menuItems,
					menuItemsRef,
					"code-diff-editor-menu",
				),
			);

			modifiedEditor.onDidDispose(() => {
				for (const disposable of disposables) {
					disposable.dispose();
				}
			});

			hostOnMount?.(editor, monacoInstance);
		};

		// Opaque frame: Monaco never sits on a translucent surface.
		const editorElement = (
			<div
				ref={frameRef}
				data-slot="code-diff-editor"
				className={CODE_EDITOR_FRAME_CLASS}
			>
				<LazyMonacoDiffEditor
					className={className}
					language={language}
					theme={theme}
					original={original}
					modified={modified}
					options={editorOptions}
					beforeMount={beforeMount}
					onMount={handleMount}
				/>
			</div>
		);

		return (
			<React.Suspense
				fallback={
					<div
						data-slot="code-diff-editor-loading"
						className={cn(
							CODE_EDITOR_FRAME_CLASS,
							"text-muted-foreground flex items-center justify-center",
						)}
					>
						<Spinner />
					</div>
				}
			>
				{menuItems && menuItems.length > 0 ? (
					<ContextMenu>
						<ContextMenuTrigger render={editorElement} />
						<ContextMenuContent className="min-w-48">
							{menuItems.map((item) => (
								<React.Fragment key={item.id}>
									<ContextMenuItem
										disabled={item.disabled}
										onClick={() =>
											runCodeEditorMenuItem(
												modifiedEditorRef,
												item,
											)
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
				) : (
					editorElement
				)}
			</React.Suspense>
		);
	},
);
CodeDiffEditor.displayName = "CodeDiffEditor";
