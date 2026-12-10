import {
	cleanup,
	fireEvent,
	render,
	screen,
	waitFor,
	within,
} from "@testing-library/react";
import { afterEach, expect, test, vi } from "vitest";
import "@testing-library/jest-dom";
import { setModelId } from "@semoss/sdk";
import { EngineModelSettings } from "./engine-model-settings";

const METADATA = {
	engineId: "e1",
	modelId: "gpt-5",
	reasoning: true,
	reasoningConfig: {
		default_effort: "medium",
		mandatory: false,
		// Stored strongest first, the way providers write it.
		supported_efforts: ["max", "high", "medium", "low"],
		supports_max_tokens: true,
	},
};

const { runPixel } = vi.hoisted(() => ({
	runPixel: vi.fn(async (_pixel: string): Promise<unknown> => ({})),
}));

vi.mock("@semoss/sdk", async (importOriginal) => ({
	...(await importOriginal<typeof import("@semoss/sdk")>()),
	setModelId: vi.fn(),
}));

vi.mock("@semoss/sdk/react", () => ({
	useSessionInsight: () => ({ run: runPixel, insightId: "insight-1" }),
	usePixel: (pixel: string) => {
		if (pixel.startsWith("GetModelMetadata")) {
			return { status: "SUCCESS", data: METADATA, refresh: () => {} };
		}
		if (pixel.startsWith("GetStaticModelMetadata")) {
			return {
				status: "SUCCESS",
				data: { id: "gpt-5", reasoning: true },
				refresh: () => {},
			};
		}
		return { status: "INITIAL", data: undefined, refresh: () => {} };
	},
}));

const EFFORT_WARNING =
	"engine-model-settings--reasoning-default-effort-warning";
const CHANGE_MODEL_ID = "engine-model-settings--change-model-id-btn";
const CATALOG_APPLY_DIALOG = "engine-model-settings--catalog-apply-dialog";

afterEach(() => {
	cleanup();
	vi.clearAllMocks();
});

const efforts = () =>
	within(
		screen.getByTestId(
			"engine-model-settings--reasoning-supported-efforts",
		),
	);

const stateOf = (label: string) =>
	efforts().getByText(label).hasAttribute("data-pressed") ? "on" : "off";

test("renders stored efforts weakest to strongest, all selected", () => {
	render(<EngineModelSettings engineId="e1" permission="OWNER" />);

	expect(
		efforts()
			.getAllByRole("button")
			.map((button) => button.textContent),
	).toEqual(["Low", "Medium", "High", "Max"]);

	for (const label of ["Low", "Medium", "High", "Max"]) {
		expect(stateOf(label)).toBe("on");
	}
	expect(screen.queryByTestId(EFFORT_WARNING)).not.toBeInTheDocument();
});

test("deselecting one effort leaves the others selected", () => {
	render(<EngineModelSettings engineId="e1" permission="OWNER" />);

	fireEvent.click(efforts().getByText("High"));

	expect(stateOf("High")).toBe("off");
	expect(stateOf("Low")).toBe("on");
	expect(stateOf("Medium")).toBe("on");
	expect(stateOf("Max")).toBe("on");

	// Medium is still selected, so the default effort has nothing to warn about.
	expect(screen.queryByTestId(EFFORT_WARNING)).not.toBeInTheDocument();
});

test("moves the default effort to the nearest one still selected", () => {
	render(<EngineModelSettings engineId="e1" permission="OWNER" />);

	// Medium is the stored default, so deselecting it has to rehome the default
	// rather than leave it pointing at an unselected effort.
	fireEvent.click(efforts().getByText("Medium"));

	expect(
		screen.getByTestId("engine-model-settings--reasoning-default-effort"),
	).toHaveTextContent("Low");
	expect(screen.queryByTestId(EFFORT_WARNING)).not.toBeInTheDocument();
});

test("hides the effort fields while reasoning is off", () => {
	render(<EngineModelSettings engineId="e1" permission="OWNER" />);

	fireEvent.click(screen.getByTestId("engine-model-settings--reasoning"));

	expect(
		screen.queryByTestId(
			"engine-model-settings--reasoning-supported-efforts",
		),
	).not.toBeInTheDocument();
	expect(
		screen.queryByTestId("engine-model-settings--reasoning-default-effort"),
	).not.toBeInTheDocument();

	// Switching it back on restores the stored selection untouched.
	fireEvent.click(screen.getByTestId("engine-model-settings--reasoning"));

	for (const label of ["Low", "Medium", "High", "Max"]) {
		expect(stateOf(label)).toBe("on");
	}
});

test("keeps the last effort selected while reasoning is on", () => {
	render(<EngineModelSettings engineId="e1" permission="OWNER" />);

	for (const label of ["Low", "Medium", "High", "Max"]) {
		fireEvent.click(efforts().getByText(label));
	}

	// The final deselection is refused, so one effort survives.
	expect(
		["Low", "Medium", "High", "Max"].filter(
			(label) => stateOf(label) === "on",
		),
	).toHaveLength(1);
});

/** Open the Change Model ID dialog and submit a new id. */
const changeModelId = async (newModelId: string) => {
	fireEvent.click(screen.getByTestId(CHANGE_MODEL_ID));
	const input = await screen.findByTestId(
		"changeModelIdDialog-model-id-input",
	);
	expect(input).toHaveValue("gpt-5");
	fireEvent.change(input, { target: { value: newModelId } });
	fireEvent.click(screen.getByTestId("changeModelIdDialog-change-btn"));
};

test("offers the model id change to owners only", () => {
	const { unmount } = render(
		<EngineModelSettings engineId="e1" permission="EDIT" />,
	);
	expect(screen.queryByTestId(CHANGE_MODEL_ID)).not.toBeInTheDocument();
	expect(
		screen.getByText(/Only an owner can change it\./),
	).toBeInTheDocument();
	unmount();

	render(<EngineModelSettings engineId="e1" permission="OWNER" />);
	expect(screen.getByTestId(CHANGE_MODEL_ID)).toBeEnabled();
	expect(
		screen.queryByText(/Only an owner can change it\./),
	).not.toBeInTheDocument();
});

test("offers the new id's catalog settings and updates the page once that closes", async () => {
	vi.mocked(setModelId).mockResolvedValueOnce({
		engineId: "e1",
		modelId: "gpt-6",
		previousModelId: "gpt-5",
		catalogKey: "openai/gpt-6",
		messages: { success: [], warnings: [] },
	});
	runPixel.mockResolvedValueOnce({
		errors: [],
		pixelReturn: [
			{
				operationType: ["OPERATION"],
				output: { changedFields: ["contextWindow"] },
			},
		],
	});
	const onUpdated = vi.fn();
	render(
		<EngineModelSettings
			engineId="e1"
			permission="OWNER"
			onUpdated={onUpdated}
		/>,
	);

	await changeModelId(" gpt-6 ");

	expect(await screen.findByTestId(CATALOG_APPLY_DIALOG)).toHaveTextContent(
		"Reset to catalog defaults",
	);
	expect(setModelId).toHaveBeenCalledWith(
		{ engineId: "e1", modelId: "gpt-6" },
		"insight-1",
	);
	expect(runPixel).toHaveBeenCalledWith(
		'ApplyModelCatalogMetadata(engine=["e1"], dryRun=[true]);',
	);
	// the page update remounts the card, so it waits for the offer
	expect(onUpdated).not.toHaveBeenCalled();

	fireEvent.click(
		screen.getByTestId("engine-model-settings--catalog-apply-cancel"),
	);

	expect(onUpdated).toHaveBeenCalledTimes(1);
});

test("updates the page at once when the catalog has no entry for the new id", async () => {
	vi.mocked(setModelId).mockResolvedValueOnce({
		engineId: "e1",
		modelId: "in-house-model",
		previousModelId: "gpt-5",
		catalogKey: null,
		messages: { success: [], warnings: [] },
	});
	const onUpdated = vi.fn();
	render(
		<EngineModelSettings
			engineId="e1"
			permission="OWNER"
			onUpdated={onUpdated}
		/>,
	);

	await changeModelId("in-house-model");

	await waitFor(() => expect(onUpdated).toHaveBeenCalledTimes(1));
	expect(screen.queryByTestId(CATALOG_APPLY_DIALOG)).not.toBeInTheDocument();
	expect(runPixel).not.toHaveBeenCalled();
});

test("refuses the id the model already calls", async () => {
	render(<EngineModelSettings engineId="e1" permission="OWNER" />);

	await changeModelId("gpt-5");

	expect(
		await screen.findByText("The model already calls this ID"),
	).toBeInTheDocument();
	expect(setModelId).not.toHaveBeenCalled();
});
