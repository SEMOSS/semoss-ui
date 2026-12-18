// @vitest-environment jsdom

import { act, type ReactNode } from "react";
import { createRoot, type Root } from "react-dom/client";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import type { Engine } from "@semoss/shared";
import { EnginePickerField } from "./engine-picker-field";

const { usePixel } = vi.hoisted(() => ({ usePixel: vi.fn() }));

vi.mock("@semoss/sdk/react", () => ({ usePixel }));
// EngineSelect renders the list it is given in place, without opening the popup
vi.mock("@semoss/shared", () => ({
	EngineSelect: ({ engines }: { engines?: Engine[] }) => (
		<div data-testid="engine-select" data-lists-given={String(!!engines)}>
			{engines?.map((engine) => (
				<div key={engine.engine_id} data-engine-id={engine.engine_id} />
			))}
		</div>
	),
}));
vi.mock("@semoss/ui/field", () => ({
	Field: ({ children }: { children: ReactNode }) => <div>{children}</div>,
	FieldLabel: ({ children }: { children: ReactNode }) => (
		<span>{children}</span>
	),
}));

/**
 * Makes a model engine as MyEngines returns it.
 *
 * @param id - The engine id.
 * @param subtype - The engine subtype, such as BEDROCK.
 * @param capability - What the model does; left out when not set.
 */
function model(id: string, subtype: string, capability?: string): Engine {
	return {
		engine_id: id,
		engine_name: id,
		engine_display_name: id,
		engine_type: "MODEL",
		engine_subtype: subtype,
		...(capability ? { capabilities: { capability } } : {}),
	} as Engine;
}

const MODELS = [
	model("chat", "BEDROCK", "TEXT_GENERATION"),
	model("rerank", "BEDROCK", "RERANKING"),
	model("decision", "TYPESAFE"),
	model("not-described", "OPEN_AI"),
];

let root: Root;
let container: HTMLDivElement;

/** Returns the ids of the engines the picker offers. */
async function offeredEngines(
	props: Partial<Parameters<typeof EnginePickerField>[0]>,
) {
	await act(async () =>
		root.render(
			<EnginePickerField
				label="AI Engine"
				name=""
				value=""
				engineTypes={["MODEL"]}
				onChange={vi.fn()}
				{...props}
			/>,
		),
	);
	return Array.from(
		container.querySelectorAll<HTMLElement>("[data-engine-id]"),
	).map((option) => option.dataset.engineId);
}

describe("EnginePickerField", () => {
	beforeEach(() => {
		vi.stubGlobal("IS_REACT_ACT_ENVIRONMENT", true);
		usePixel.mockImplementation((pixel: string) => ({
			data: pixel ? MODELS : [],
		}));
		container = document.createElement("div");
		document.body.append(container);
		root = createRoot(container);
	});

	afterEach(async () => {
		await act(async () => root.unmount());
		container.remove();
		vi.unstubAllGlobals();
	});

	it("leaves out the models with an excluded capability", async () => {
		expect(
			await offeredEngines({ excludedCapabilities: ["RERANKING"] }),
		).toEqual(["chat", "decision", "not-described"]);
	});

	it("applies excluded subtypes and capabilities together", async () => {
		expect(
			await offeredEngines({
				excludedEngineSubtypes: ["TYPESAFE"],
				excludedCapabilities: ["RERANKING"],
			}),
		).toEqual(["chat", "not-described"]);
	});

	it("offers only the allowed subtypes", async () => {
		expect(
			await offeredEngines({ allowedEngineSubtypes: ["TYPESAFE"] }),
		).toEqual(["decision"]);
	});

	it("keeps a restricted picker searchable", async () => {
		await offeredEngines({ excludedCapabilities: ["RERANKING"] });
		expect(
			container.querySelector("[data-testid='engine-select']"),
		).not.toBeNull();
	});

	it("reads every engine page by page when nothing is restricted", async () => {
		expect(await offeredEngines({})).toEqual([]);
		expect(
			container
				.querySelector("[data-testid='engine-select']")
				?.getAttribute("data-lists-given"),
		).toBe("false");
	});
});
