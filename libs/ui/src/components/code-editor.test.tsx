import { render } from "@testing-library/react";
import { describe, expect, it, vi } from "vitest";
import { CodeDiffEditor } from "@/components/code-diff-editor";
import { CodeEditor } from "@/components/code-editor";

// Monaco never loads here; the mocks hand the props Monaco would receive back to the test.
type Props = {
	beforeMount: (monaco: unknown) => void;
	onMount: (editor: unknown, monaco: unknown) => void;
	onValidate?: unknown;
};

const captured = vi.hoisted(() => ({
	editor: null as Props | null,
	diff: null as Props | null,
}));

vi.mock("@/lib/monaco-loader", () => ({
	LazyMonacoEditor: (props: Props) => {
		captured.editor = props;
		return null;
	},
	LazyMonacoDiffEditor: (props: Props) => {
		captured.diff = props;
		return null;
	},
}));

const fakeMonaco = () => ({
	editor: { defineTheme: vi.fn(), setTheme: vi.fn() },
	languages: { registerCompletionItemProvider: vi.fn() },
	KeyCode: { F1: 59 },
	KeyMod: { CtrlCmd: 2048 },
});

const fakeEditor = () => ({
	updateOptions: vi.fn(),
	onDidDispose: vi.fn(),
	addAction: vi.fn(),
	addCommand: vi.fn(),
	getModifiedEditor: vi.fn(),
	getOriginalEditor: vi.fn(),
});

describe("CodeEditor host hooks", () => {
	it("runs beforeMount after the theme is defined", () => {
		const order: string[] = [];
		const monaco = fakeMonaco();
		monaco.editor.defineTheme.mockImplementation(() => order.push("theme"));
		const beforeMount = vi.fn(() => order.push("host"));

		render(<CodeEditor code="" beforeMount={beforeMount} />);
		captured.editor?.beforeMount(monaco);

		expect(beforeMount).toHaveBeenCalledWith(monaco);
		expect(order).toEqual(["theme", "host"]);
	});

	it("calls onMount with the editor and monaco after its own setup", () => {
		const editor = fakeEditor();
		const monaco = fakeMonaco();
		const onMount = vi.fn(() => {
			expect(editor.updateOptions).toHaveBeenCalled();
		});

		render(
			<CodeEditor
				code=""
				onMount={onMount}
				options={{ fontFamily: "mono" }}
			/>,
		);
		captured.editor?.onMount(editor, monaco);

		expect(onMount).toHaveBeenCalledWith(editor, monaco);
	});

	it("passes onValidate through to Monaco", () => {
		const onValidate = vi.fn();
		render(<CodeEditor code="" onValidate={onValidate} />);
		expect(captured.editor?.onValidate).toBe(onValidate);
	});
});

describe("CodeDiffEditor host hooks", () => {
	it("runs beforeMount after the theme and onMount after setup", () => {
		const monaco = fakeMonaco();
		const beforeMount = vi.fn();
		const onMount = vi.fn();
		const modified = fakeEditor();
		const diff = {
			...fakeEditor(),
			getModifiedEditor: () => modified,
			getOriginalEditor: () => fakeEditor(),
		};

		render(
			<CodeDiffEditor
				original=""
				modified=""
				beforeMount={beforeMount}
				onMount={onMount}
				options={{ fontFamily: "mono" }}
			/>,
		);
		captured.diff?.beforeMount(monaco);
		captured.diff?.onMount(diff, monaco);

		expect(monaco.editor.defineTheme).toHaveBeenCalled();
		expect(beforeMount).toHaveBeenCalledWith(monaco);
		expect(onMount).toHaveBeenCalledWith(diff, monaco);
	});
});
