// @vitest-environment jsdom
import { act } from "react";
import { createRoot, type Root } from "react-dom/client";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import type { TemplatePptxConfig } from "../../../domain/automation-workflow.types";
import { PptxPickContext, type PptxShapeSelection } from "../pptx-pick-context";
import { parseSeriesValues, TemplatePptxForm } from "./template-pptx-form";

type ToastOptions = {
	title: string;
	actionProps: { children: string; onClick: () => void };
};

vi.mock("@semoss/sdk/react", () => ({
	usePixel: () => ({ status: "IDLE", data: undefined }),
	runPixel: vi.fn(),
}));

const toast = vi.hoisted(() => ({
	add: vi.fn((_options: ToastOptions) => "toast-1"),
	close: vi.fn(),
}));
vi.mock("@semoss/ui/toast", async (importOriginal) => ({
	...(await importOriginal<typeof import("@semoss/ui/toast")>()),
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
	readOnly = false,
) {
	await act(async () =>
		root.render(
			<PptxPickContext.Provider value={{ shapeSelection, onPickShapes }}>
				<TemplatePptxForm
					config={formConfig}
					upstreamVars={[]}
					onChange={onChange}
					appId="app-1"
					readOnly={readOnly}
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
		expect(toast.add).toHaveBeenCalledExactlyOnceWith({
			title: "Title 1 was added to Shape Replacements",
			actionProps: { children: "Undo", onClick: expect.any(Function) },
		});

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
		toast.add.mock.calls[0][0].actionProps.onClick();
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
		expect(toast.add).toHaveBeenCalledExactlyOnceWith({
			title: "Title 1 is already a replacement",
			actionProps: { children: "Remove", onClick: expect.any(Function) },
		});
	});

	it("ignores a selected shape when pick mode is off", async () => {
		await renderForm({ shapeName: "Title 1", shapeType: "text", token: 1 });

		expect(onChange).not.toHaveBeenCalled();
		expect(toast.add).not.toHaveBeenCalled();
	});

	it("applies a selected shape once, not again when read-only switches off", async () => {
		const selection = { shapeName: "Title 1", shapeType: "text", token: 1 };
		await renderForm();
		await clickPickShapes();
		await renderForm(selection);
		expect(onChange).toHaveBeenCalledTimes(1);
		onChange.mockClear();
		toast.add.mockClear();

		// Viewing a past run makes the form read-only. Leaving it must not
		// replay the old click, here on a config the shape was removed from.
		await renderForm(selection, config, true);
		await renderForm(selection, config, false);

		expect(onChange).not.toHaveBeenCalled();
		expect(toast.add).not.toHaveBeenCalled();
	});

	it("ignores for good a shape selected while the form was read-only", async () => {
		await renderForm();
		await clickPickShapes();

		await renderForm(
			{ shapeName: "Title 1", shapeType: "text", token: 1 },
			config,
			true,
		);
		await renderForm(
			{ shapeName: "Title 1", shapeType: "text", token: 1 },
			config,
			false,
		);

		expect(onChange).not.toHaveBeenCalled();
	});

	it("dismisses its toast when the form unmounts", async () => {
		await renderForm();
		await clickPickShapes();
		await renderForm({ shapeName: "Title 1", shapeType: "text", token: 1 });
		toast.close.mockClear();

		await act(async () => root.render(null));

		expect(toast.close).toHaveBeenCalledWith("toast-1");
	});

	it("shows a chart whose whole series list is a variable reference", async () => {
		// The server accepts this and the assistant can save it.
		await renderForm(null, {
			...config,
			replacements: [
				{
					shapeName: "Chart 1",
					type: "chart",
					categories: ["Q1", "Q2"],
					series: ["$", "{chart_series}"].join(""),
				},
			],
		});

		expect(container.textContent).toContain("chart_series");
	});
});

describe("parseSeriesValues", () => {
	it("reads comma-separated numbers", () => {
		expect(parseSeriesValues("5.1, 5.8,6")).toEqual([5.1, 5.8, 6]);
		expect(parseSeriesValues("-2, 1e3")).toEqual([-2, 1000]);
	});

	it("skips blank parts instead of reading them as 0", () => {
		expect(parseSeriesValues("")).toEqual([]);
		expect(parseSeriesValues("  ")).toEqual([]);
		expect(parseSeriesValues("5.1,")).toEqual([5.1]);
		expect(parseSeriesValues("5,,7")).toEqual([5, 7]);
	});

	it("keeps an exact variable reference as text", () => {
		const reference = ["$", "{sales.values}"].join("");

		expect(parseSeriesValues(reference)).toBe(reference);
	});
});
