import {
	cleanup,
	fireEvent,
	render,
	screen,
	waitFor,
	within,
} from "@testing-library/react";
import { useState } from "react";
import { afterEach, expect, test, vi } from "vitest";
import "@testing-library/jest-dom";
import {
	HttpError,
	type SmssChange,
	type SmssEntry,
	updateEngineSmssValues,
} from "@semoss/sdk";
import { toast } from "@semoss/ui/toast";
import { SmssVariablesTable } from "./smss-variables-table";

vi.mock("@semoss/sdk", async (importOriginal) => ({
	...(await importOriginal<typeof import("@semoss/sdk")>()),
	updateEngineSmssValues: vi.fn(),
}));

vi.mock("@semoss/ui/toast", async (importOriginal) => {
	const actual = await importOriginal<typeof import("@semoss/ui/toast")>();
	return {
		...actual,
		toast: { add: vi.fn() },
	};
});

const ENTRIES: SmssEntry[] = [
	{
		key: "ENGINE",
		value: "engine-1",
		secret: false,
		storedIn: "FILE",
		locked: true,
		removable: false,
	},
	{
		key: "MODEL",
		value: "gpt-5",
		secret: false,
		storedIn: "FILE",
		locked: false,
		removable: false,
	},
	{
		key: "OPEN_AI_KEY",
		value: null,
		secret: true,
		storedIn: "SECRET_STORE",
		locked: false,
		removable: true,
	},
];

interface HarnessProps {
	/** Called after a save */
	onSaved: () => void;
	/** Called when a save is refused because the smss changed */
	onConflict: () => void;
}

const Harness = ({ onSaved, onConflict }: HarnessProps) => {
	const [changes, setChanges] = useState<SmssChange[]>([]);
	return (
		<SmssVariablesTable
			engineId="engine-1"
			entries={ENTRIES}
			smssHash="hash-1"
			changes={changes}
			onChangesChange={setChanges}
			admin={false}
			onSaved={onSaved}
			onConflict={onConflict}
		/>
	);
};

const renderTable = () => {
	const onSaved = vi.fn();
	const onConflict = vi.fn();
	render(<Harness onSaved={onSaved} onConflict={onConflict} />);
	return { onSaved, onConflict };
};

const row = (key: string) => screen.getByTestId(`smssVariables-row-${key}`);

const submitDialog = async (key: string | null, value: string) => {
	if (key !== null) {
		fireEvent.change(screen.getByTestId("smssVariablesDialog-key-input"), {
			target: { value: key },
		});
	}
	fireEvent.change(screen.getByTestId("smssVariablesDialog-value-input"), {
		target: { value },
	});
	fireEvent.click(screen.getByTestId("smssVariablesDialog-submit-btn"));
	await waitFor(() =>
		expect(
			screen.queryByTestId("smssVariablesDialog-submit-btn"),
		).not.toBeInTheDocument(),
	);
};

afterEach(() => {
	cleanup();
	vi.clearAllMocks();
});

test("shows the variables in order, hides secrets and locks the engine's own keys", () => {
	renderTable();

	expect(
		screen
			.getAllByTestId(/^smssVariables-row-/)
			.map((item) => item.getAttribute("data-testid")),
	).toEqual([
		"smssVariables-row-ENGINE",
		"smssVariables-row-MODEL",
		"smssVariables-row-OPEN_AI_KEY",
	]);
	expect(within(row("OPEN_AI_KEY")).getByText("********")).toBeVisible();
	expect(within(row("ENGINE")).getByText("Locked")).toBeVisible();
	expect(within(row("ENGINE")).queryAllByRole("button")).toHaveLength(0);
	expect(
		within(row("MODEL")).getByRole("button", { name: "Remove MODEL" }),
	).toBeDisabled();
	expect(screen.getByTestId("smssVariables-save-btn")).toBeDisabled();
});

test("saves the staged changes in order and clears them", async () => {
	vi.mocked(updateEngineSmssValues).mockResolvedValue({
		smssHash: "hash-2",
	});
	const { onSaved } = renderTable();

	fireEvent.click(
		within(row("MODEL")).getByRole("button", { name: "Edit MODEL" }),
	);
	await submitDialog(null, "gpt-6");
	fireEvent.click(screen.getByTestId("smssVariables-add-btn"));
	await submitDialog("TEMPERATURE", "0.2");
	fireEvent.click(
		within(row("OPEN_AI_KEY")).getByRole("button", {
			name: "Remove OPEN_AI_KEY",
		}),
	);

	expect(within(row("MODEL")).getByText("Changed")).toBeVisible();
	expect(within(row("TEMPERATURE")).getByText("New")).toBeVisible();
	expect(within(row("OPEN_AI_KEY")).getByText("Removed")).toBeVisible();

	fireEvent.click(screen.getByTestId("smssVariables-save-btn"));

	await waitFor(() => expect(onSaved).toHaveBeenCalledOnce());
	expect(updateEngineSmssValues).toHaveBeenCalledExactlyOnceWith({
		engineId: "engine-1",
		changes: [
			{ key: "MODEL", value: "gpt-6" },
			{ key: "TEMPERATURE", value: "0.2" },
			{ key: "OPEN_AI_KEY", remove: true },
		],
		smssHash: "hash-1",
		admin: false,
	});
	expect(toast.add).toHaveBeenCalledOnce();
	expect(toast.add).toHaveBeenCalledWith(
		expect.objectContaining({ type: "success" }),
	);
	expect(screen.queryByTestId("smssVariables-row-TEMPERATURE")).toBeNull();
});

test("refuses a key the smss already holds", async () => {
	renderTable();

	fireEvent.click(screen.getByTestId("smssVariables-add-btn"));
	fireEvent.change(screen.getByTestId("smssVariablesDialog-key-input"), {
		target: { value: "MODEL" },
	});
	fireEvent.click(screen.getByTestId("smssVariablesDialog-submit-btn"));

	expect(
		await screen.findByText("This key already exists"),
	).toBeInTheDocument();
});

test("hands a save refused because the smss changed to the page", async () => {
	vi.mocked(updateEngineSmssValues).mockRejectedValue(
		new HttpError("The smss changed", 409, { errorCode: "SMSS_CHANGED" }),
	);
	const { onSaved, onConflict } = renderTable();

	fireEvent.click(
		within(row("MODEL")).getByRole("button", { name: "Edit MODEL" }),
	);
	await submitDialog(null, "gpt-6");
	fireEvent.click(screen.getByTestId("smssVariables-save-btn"));

	await waitFor(() => expect(onConflict).toHaveBeenCalledOnce());
	expect(onSaved).not.toHaveBeenCalled();
	expect(toast.add).not.toHaveBeenCalled();
	expect(within(row("MODEL")).getByText("Changed")).toBeVisible();
});
