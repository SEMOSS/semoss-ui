/**
 * Editor wiring shared by `CodeEditor` and `CodeDiffEditor` (its modified side): completion
 * providers, menu keybindings, and running a menu item. Type-only Monaco imports, so this module
 * never pulls Monaco into another entry.
 */
import type * as monaco from "monaco-editor";

/** The Monaco namespace handed to `beforeMount` and `onMount`. */
type MonacoApi = typeof import("monaco-editor");

/** One row of `CodeEditor`'s right-click menu, with optional Monaco keybindings. */
export interface CodeEditorMenuItem {
	/** Unique identifier for the menu item. */
	id: string;
	/** Label shown in the context menu. */
	label: string;
	/** Called with the live editor instance when the item is selected. */
	onSelect: (editor: monaco.editor.IStandaloneCodeEditor) => void;
	/** Whether the item is disabled. */
	disabled?: boolean;
	/** Text shown at the end of the context-menu row. */
	shortcut?: string;
	/** Render a separator after this item. */
	separator?: boolean;
	/** Monaco keybindings scoped to this editor instance. */
	keybindings?: (monacoInstance: MonacoApi) => number[];
}

/** One completion provider or several, as `CodeEditor`'s `completion` prop takes them. */
export type CodeEditorCompletion =
	| monaco.languages.CompletionItemProvider
	| monaco.languages.CompletionItemProvider[];

/**
 * F1 has no built-in "off" option, so rebinding it to a no-op is how Monaco's command palette is
 * disabled.
 */
export function disableCommandPalette(
	editor: monaco.editor.IStandaloneCodeEditor,
	monacoInstance: MonacoApi,
) {
	editor.addCommand(monacoInstance.KeyCode.F1, () => {});
}

/** Registers each `completion` provider for `language`; returns the registrations to dispose. */
export function registerCompletionProviders(
	monacoInstance: MonacoApi,
	language: string,
	completion: CodeEditorCompletion | undefined,
): monaco.IDisposable[] {
	const providers = completion
		? Array.isArray(completion)
			? completion
			: [completion]
		: [];
	return providers.map((provider) =>
		monacoInstance.languages.registerCompletionItemProvider(
			language,
			provider,
		),
	);
}

/**
 * Adds an editor action for each menu item with `keybindings`, under `<idPrefix>.<item id>`. The
 * action looks the item up in `itemsRef` when it runs, so a re-render's `onSelect` and `disabled`
 * apply without re-registering. Returns the actions to dispose.
 */
export function registerMenuKeybindings(
	editor: monaco.editor.IStandaloneCodeEditor,
	monacoInstance: MonacoApi,
	items: CodeEditorMenuItem[] | undefined,
	itemsRef: { readonly current: CodeEditorMenuItem[] | undefined },
	idPrefix: string,
): monaco.IDisposable[] {
	const disposables: monaco.IDisposable[] = [];
	for (const item of items ?? []) {
		if (!item.keybindings) {
			continue;
		}

		disposables.push(
			editor.addAction({
				id: `${idPrefix}.${item.id}`,
				label: item.label,
				keybindings: item.keybindings(monacoInstance),
				run: () => {
					const currentItem = itemsRef.current?.find(
						(candidate) => candidate.id === item.id,
					);
					if (!currentItem || currentItem.disabled) {
						return;
					}
					currentItem.onSelect(editor);
				},
			}),
		);
	}
	return disposables;
}

/**
 * Runs a menu item on the editor in `editorRef`. The menu hands focus back to its trigger as it
 * closes, so the editor is refocused a tick later; otherwise the command lands on a blurred
 * editor and the cursor and selection are lost.
 */
export function runCodeEditorMenuItem(
	editorRef: { readonly current: monaco.editor.IStandaloneCodeEditor | null },
	item: CodeEditorMenuItem,
) {
	window.setTimeout(() => {
		const editor = editorRef.current;
		if (!editor) {
			return;
		}
		editor.focus();
		item.onSelect(editor);
	}, 0);
}
