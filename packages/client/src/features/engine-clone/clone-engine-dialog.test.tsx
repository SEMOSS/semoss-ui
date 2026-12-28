import {
	cleanup,
	fireEvent,
	render,
	screen,
	waitFor,
} from "@testing-library/react";
import { afterEach, beforeEach, expect, test, vi } from "vitest";
import "@testing-library/jest-dom";
import {
	applyModelCatalogMetadata,
	cloneEngine,
	setModelId,
} from "@semoss/sdk";
import { toast } from "@semoss/ui/toast";
import { CloneEngineDialog } from "./clone-engine-dialog";

vi.mock("@semoss/sdk", async (importOriginal) => ({
	...(await importOriginal<typeof import("@semoss/sdk")>()),
	cloneEngine: vi.fn(),
	setModelId: vi.fn(),
	applyModelCatalogMetadata: vi.fn(),
}));

vi.mock("@semoss/sdk/react", () => ({
	useSessionInsight: () => ({ insightId: "insight-1" }),
	useSessionPixel: () => ({ status: "SUCCESS", data: { exists: true } }),
}));

vi.mock("@semoss/ui/toast", async (importOriginal) => {
	const actual = await importOriginal<typeof import("@semoss/ui/toast")>();
	return {
		...actual,
		toast: { add: vi.fn() },
	};
});

const NAME_INPUT = "cloneEngineDialog-name-input";
const MODEL_ID_INPUT = "cloneEngineDialog-model-id-input";
const NO_MESSAGES = { success: [], warnings: [] };

const renderDialog = (modelId?: string, engineName = "GPT 5") => {
	const onSubmit = vi.fn();
	render(
		<CloneEngineDialog
			open
			engineId="e1"
			engineName={engineName}
			engineLabel="Model"
			modelId={modelId}
			onSubmit={onSubmit}
		/>,
	);
	return onSubmit;
};

const clone = () =>
	fireEvent.click(screen.getByTestId("cloneEngineDialog-clone-btn"));

beforeEach(() => {
	vi.mocked(cloneEngine).mockResolvedValue({
		engineId: "clone-1",
		name: "GPT 5 Copy",
		engineType: "MODEL",
		messages: NO_MESSAGES,
	});
});

afterEach(() => {
	cleanup();
	vi.clearAllMocks();
});

test("asks for a model id only for a model", () => {
	renderDialog();
	expect(screen.queryByTestId(MODEL_ID_INPUT)).not.toBeInTheDocument();
	cleanup();

	renderDialog("gpt-5");
	expect(screen.getByTestId(MODEL_ID_INPUT)).toHaveValue("gpt-5");
});

test("a clone that keeps the model id only clones", async () => {
	const onSubmit = renderDialog("gpt-5");

	expect(screen.getByRole("status")).toHaveTextContent(
		/resourceName\.taken|Name is already taken/,
	);
	expect(screen.getByTestId("cloneEngineDialog-clone-btn")).toBeEnabled();
	clone();

	await waitFor(() => expect(onSubmit).toHaveBeenCalledWith("clone-1"));
	expect(cloneEngine).toHaveBeenCalledWith(
		{ engineId: "e1", name: "GPT 5 Copy" },
		"insight-1",
	);
	expect(setModelId).not.toHaveBeenCalled();
	expect(applyModelCatalogMetadata).not.toHaveBeenCalled();
});

test("a clone with a new model id calls it with the catalog's settings", async () => {
	vi.mocked(setModelId).mockResolvedValueOnce({
		engineId: "clone-1",
		modelId: "gpt-6",
		previousModelId: "gpt-5",
		catalogKey: "openai/gpt-6",
		messages: NO_MESSAGES,
	});
	vi.mocked(applyModelCatalogMetadata).mockResolvedValueOnce({
		status: "UPDATED",
		catalogKey: "openai/gpt-6",
		changedFields: ["contextWindow"],
	});
	const onSubmit = renderDialog("gpt-5");

	fireEvent.change(screen.getByTestId(MODEL_ID_INPUT), {
		target: { value: "gpt-6" },
	});
	clone();

	await waitFor(() => expect(onSubmit).toHaveBeenCalledWith("clone-1"));
	expect(setModelId).toHaveBeenCalledWith(
		{ engineId: "clone-1", modelId: "gpt-6" },
		"insight-1",
	);
	expect(applyModelCatalogMetadata).toHaveBeenCalledWith(
		{ engineId: "clone-1" },
		"insight-1",
	);
	expect(toast.add).toHaveBeenCalledTimes(1);
	expect(toast.add).toHaveBeenCalledWith(
		expect.objectContaining({ type: "success" }),
	);
});

test("a clone whose new model id the catalog does not know keeps its settings", async () => {
	vi.mocked(setModelId).mockResolvedValueOnce({
		engineId: "clone-1",
		modelId: "in-house-model",
		previousModelId: "gpt-5",
		catalogKey: null,
		messages: NO_MESSAGES,
	});
	const onSubmit = renderDialog("gpt-5");

	fireEvent.change(screen.getByTestId(MODEL_ID_INPUT), {
		target: { value: "in-house-model" },
	});
	clone();

	await waitFor(() => expect(onSubmit).toHaveBeenCalledWith("clone-1"));
	expect(applyModelCatalogMetadata).not.toHaveBeenCalled();
	expect(toast.add).toHaveBeenCalledTimes(1);
	expect(toast.add).toHaveBeenCalledWith(
		expect.objectContaining({ type: "warning" }),
	);
});

test("a clone still opens when its model id cannot be changed", async () => {
	vi.mocked(setModelId).mockRejectedValueOnce(new Error("Refused"));
	const onSubmit = renderDialog("gpt-5");

	fireEvent.change(screen.getByTestId(MODEL_ID_INPUT), {
		target: { value: "gpt-6" },
	});
	clone();

	await waitFor(() => expect(onSubmit).toHaveBeenCalledWith("clone-1"));
	expect(toast.add).toHaveBeenCalledWith(
		expect.objectContaining({
			type: "warning",
			title: expect.stringContaining("Refused"),
		}),
	);
});

test("starts the clone's name from the engine's, without the characters a name cannot hold", () => {
	renderDialog(undefined, "2024/Sales (EU).v2");

	expect(screen.getByTestId(NAME_INPUT)).toHaveValue("Sales EU v2 Copy");
});

test("refuses a name a new engine cannot have", async () => {
	const onSubmit = renderDialog();

	fireEvent.change(screen.getByTestId(NAME_INPUT), {
		target: { value: "GPT 5.1" },
	});
	clone();

	expect(
		await screen.findByText(
			"Start with a letter, then use only letters, numbers, spaces, hyphens and underscores.",
		),
	).toBeInTheDocument();
	expect(cloneEngine).not.toHaveBeenCalled();
	expect(onSubmit).not.toHaveBeenCalled();
});

test("refuses a model id with characters providers do not use", async () => {
	const onSubmit = renderDialog("gpt-5");

	fireEvent.change(screen.getByTestId(MODEL_ID_INPUT), {
		target: { value: "gpt 6'" },
	});
	clone();

	expect(
		await screen.findByText("Use only letters, digits and . _ - : / @ +"),
	).toBeInTheDocument();
	expect(cloneEngine).not.toHaveBeenCalled();
	expect(onSubmit).not.toHaveBeenCalled();
});
