import {
	act,
	cleanup,
	fireEvent,
	render,
	screen,
} from "@testing-library/react";
import { afterEach, beforeEach, expect, it, vi } from "vitest";
import { useSessionPixel } from "@semoss/sdk/react";
import { useForm } from "@semoss/ui/form";
import { CatalogNewFormInput } from "./catalog-new-form-input";
import { CatalogNewInput } from "./catalog-new-input";

vi.mock("@semoss/sdk/react", () => ({ useSessionPixel: vi.fn() }));
vi.mock("@semoss/i18n", () => ({
	useTranslation: () => ({
		t: (key: string) =>
			({
				"resourceName.placeholder": "Enter name",
				"resourceName.checking": "Checking name availability",
				"resourceName.available": "Name is available",
				"resourceName.taken": "Name is already taken",
				"resourceName.error": "Could not check name availability",
			})[key],
	}),
}));

const pixel = vi.mocked(useSessionPixel);
const actions = { refresh: vi.fn(), update: vi.fn() };

beforeEach(() => {
	vi.useFakeTimers();
	pixel.mockImplementation((request) => ({
		...actions,
		status: request ? "SUCCESS" : "INITIAL",
		data: request ? { exists: request.includes("Current") } : undefined,
	}));
});

afterEach(() => {
	cleanup();
	vi.useRealTimers();
	vi.resetAllMocks();
});

const renderField = (
	props: Partial<React.ComponentProps<typeof CatalogNewInput>> = {},
) => (
	<>
		<label htmlFor="name">Catalog Name</label>
		<CatalogNewInput
			kind="engine"
			value=""
			onChange={() => {}}
			inputProps={{ id: "name", "aria-describedby": "hint" }}
			{...props}
		/>
		<p id="hint">Catalog help</p>
	</>
);

it("checks the right catalog and announces the result without marking an advisory warning invalid", () => {
	const { rerender } = render(renderField({ value: "Current" }));
	expect(pixel).toHaveBeenCalledWith('CheckEngineName(engine=["Current"]);');
	const status = screen.getByRole("status");
	const input = screen.getByRole("textbox", { name: "Catalog Name" });
	expect(status.textContent).toBe("Name is already taken");
	expect(input.getAttribute("aria-describedby")).toBe(`hint ${status.id}`);
	expect(input.getAttribute("aria-invalid")).not.toBe("true");
	expect(input.parentElement?.querySelector(".text-warning")).not.toBeNull();

	rerender(
		renderField({
			kind: "project",
			value: "  New App  ",
			checkValue: "New App",
		}),
	);
	expect(status.textContent).toBe("");
	act(() => vi.advanceTimersByTime(300));
	expect(pixel).toHaveBeenLastCalledWith(
		'CheckProjectName(project=["New App"]);',
	);
	expect(status.textContent).toBe("Name is available");
	expect(input.parentElement?.querySelector(".text-success")).not.toBeNull();
	expect(input.getAttribute("value")).toBe("  New App  ");

	rerender(renderField({ kind: "project", value: "New App " }));
	act(() => vi.advanceTimersByTime(300));
	expect(pixel).toHaveBeenLastCalledWith(
		'CheckProjectName(project=["New App "]);',
	);
});

it("does not check blank, invalid, or disabled names and discards previous feedback on edit", () => {
	const { rerender } = render(renderField());
	const status = screen.getByRole("status");
	const advance = (ms: number) => act(() => vi.advanceTimersByTime(ms));
	rerender(renderField({ value: "Invalid!" }));
	advance(300);
	rerender(renderField({ value: "Disabled", disabled: true }));
	advance(300);
	expect(pixel.mock.calls.every(([request]) => !request)).toBe(true);

	rerender(renderField({ value: "Current" }));
	advance(299);
	expect(pixel.mock.calls.every(([request]) => !request)).toBe(true);
	advance(1);
	expect(status.textContent).toBe("Name is already taken");
	rerender(renderField({ value: "Another" }));
	expect(status.textContent).toBe("");
	expect(pixel).toHaveBeenLastCalledWith("");
	advance(300);
	expect(status.textContent).toBe("Name is available");
});

it.each([
	{ status: "SUCCESS", data: { exists: "false" } },
	{ status: "ERROR", data: undefined },
] as const)(
	"does not report success for a $status response without a boolean result",
	(result) => {
		pixel.mockReturnValue({ ...actions, ...result });
		render(renderField({ value: "New App" }));
		expect(screen.getByRole("status").textContent).toBe(
			"Could not check name availability",
		);
	},
);

function StandaloneCatalogForm({
	onSubmit,
}: {
	onSubmit: (data: { name: string }) => void;
}) {
	const { control, handleSubmit } = useForm({
		defaultValues: { name: "Current " },
	});
	return (
		<form onSubmit={handleSubmit(onSubmit)}>
			<CatalogNewFormInput
				control={control}
				kind="engine"
				name="name"
				label="Catalog Name"
				rules={{ required: "Enter a name" }}
			/>
			<button type="submit">Connect</button>
		</form>
	);
}

it("keeps standalone form validation separate from the advisory lookup", async () => {
	const onSubmit = vi.fn();
	render(<StandaloneCatalogForm onSubmit={onSubmit} />);
	const input = screen.getByRole("textbox", { name: "Catalog Name" });
	const submit = () =>
		act(async () => {
			fireEvent.click(screen.getByRole("button", { name: "Connect" }));
		});

	expect(pixel).toHaveBeenLastCalledWith(
		'CheckEngineName(engine=["Current "]);',
	);
	expect(screen.getByRole("status").textContent).toBe(
		"Name is already taken",
	);
	await submit();
	expect(onSubmit).toHaveBeenCalledWith(
		{ name: "Current " },
		expect.anything(),
	);

	fireEvent.change(input, { target: { value: "" } });
	await submit();
	expect(input.getAttribute("aria-describedby")).toContain(
		screen.getByText("Enter a name").id,
	);
	expect(onSubmit).toHaveBeenCalledTimes(1);
});
