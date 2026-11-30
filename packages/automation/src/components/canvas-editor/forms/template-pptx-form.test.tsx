// @vitest-environment jsdom
import { act } from "react";
import { createRoot, type Root } from "react-dom/client";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import type { TemplatePptxConfig } from "../../../domain/automation-workflow.types";
import { PptxPickContext, type PptxShapeSelection } from "../pptx-pick-context";
import { TemplatePptxForm } from "./template-pptx-form";

type ToastOptions = { action: { label: string; onClick: () => void } };

vi.mock("@semoss/sdk/react", () => ({
	usePixel: () => ({ status: "IDLE", data: undefined }),
	runPixel: vi.fn(),
}));

const toast = vi.hoisted(() =>
	Object.assign(
		vi.fn((_message: string, _options?: ToastOptions) => "toast-1"),
		{ dismiss: vi.fn() },
	),
);
vi.mock("@semoss/ui/next", async (importOriginal) => ({
	...(await importOriginal<typeof import("@semoss/ui/next")>()),
	toast,
}));

const config: TemplatePptxConfig = {
	templateFile: "decks/a.pptx",
	replacements: [],
};
let root: Root;
let container: HTMLDivElement;
const onChange = vi.fn();
const onPickShapes = vi.fn();

async function renderForm(
	shapeSelection: PptxShapeSelection | null = null,
	formConfig: TemplatePptxConfig = config,
) {
	await act(async () =>
		root.render(
			<PptxPickContext.Provider value={{ shapeSelection, onPickShapes }}>
				<TemplatePptxForm
					config={formConfig}
					upstreamVars={[]}
					onChange={onChange}
					appId="app-1"
				/>
			</PptxPickContext.Provider>,
		),
	);
}

async function clickPickShapes() {
	const button = Array.from(document.querySelectorAll("button")).find(
		(element) => element.textContent?.includes("Pick"),
	);
	await act(async () => button?.click());
}

describe("TemplatePptxForm shape picking", () => {
	beforeEach(() => {
		vi.stubGlobal("IS_REACT_ACT_ENVIRONMENT", true);
		container = document.createElement("div");
		document.body.append(container);
		root = createRoot(container);
		vi.clearAllMocks();
	});

	afterEach(async () => {
		await act(async () => root.unmount());
		container.remove();
		vi.unstubAllGlobals();
	});

	it("asks the host to open the template only when pick mode turns on", async () => {
		await renderForm();

		await clickPickShapes();
		expect(onPickShapes).toHaveBeenCalledExactlyOnceWith("decks/a.pptx");

		await clickPickShapes();
		expect(onPickShapes).toHaveBeenCalledTimes(1);
	});

	it("adds a selected shape and offers to undo it", async () => {
		await renderForm();
		await clickPickShapes();

		await renderForm({ shapeName: "Title 1", shapeType: "text", token: 1 });

		const added: TemplatePptxConfig = {
			...config,
			replacements: [{ shapeName: "Title 1", type: "text", value: "" }],
		};
		expect(onChange).toHaveBeenCalledExactlyOnceWith(added);
		expect(toast).toHaveBeenCalledExactlyOnceWith(
			"Title 1 was added to Shape Replacements",
			{ action: { label: "Undo", onClick: expect.any(Function) } },
		);

		// The action reads the latest config, so it removes only that shape.
		await renderForm(
			{ shapeName: "Title 1", shapeType: "text", token: 1 },
			{
				...added,
				replacements: [
					...added.replacements,
					{ shapeName: "Body 2", type: "text", value: "" },
				],
			},
		);
		onChange.mockClear();
		toast.mock.calls[0][1]?.action.onClick();
		expect(onChange).toHaveBeenCalledWith({
			...config,
			replacements: [{ shapeName: "Body 2", type: "text", value: "" }],
		});
	});

	it("tells the user a shape is already a replacement, and offers to remove it", async () => {
		const existing: TemplatePptxConfig = {
			...config,
			replacements: [{ shapeName: "Title 1", type: "text", value: "x" }],
		};
		await renderForm(null, existing);
		await clickPickShapes();

		await renderForm(
			{ shapeName: "Title 1", shapeType: "text", token: 1 },
			existing,
		);

		expect(onChange).not.toHaveBeenCalled();
		expect(toast).toHaveBeenCalledExactlyOnceWith(
			"Title 1 is already a replacement",
			{ action: { label: "Remove", onClick: expect.any(Function) } },
		);
	});

	it("ignores a selected shape when pick mode is off", async () => {
		await renderForm({ shapeName: "Title 1", shapeType: "text", token: 1 });

		expect(onChange).not.toHaveBeenCalled();
		expect(toast).not.toHaveBeenCalled();
	});

	it("dismisses its toast when the form unmounts", async () => {
		await renderForm();
		await clickPickShapes();
		await renderForm({ shapeName: "Title 1", shapeType: "text", token: 1 });
		toast.dismiss.mockClear();

		await act(async () => root.render(null));

		expect(toast.dismiss).toHaveBeenCalledWith("toast-1");
	});
});
