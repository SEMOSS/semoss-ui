import {
	cleanup,
	fireEvent,
	render,
	screen,
	waitFor,
} from "@testing-library/react";
import { afterEach, describe, expect, test, vi } from "vitest";
import { Form, useForm, zodResolver } from "@semoss/ui/form";
import { DatabaseRowLimitOption } from "./database-row-limit-option";
import {
	DATABASE_RUN_OPTIONS_SCHEMA,
	type DatabaseRunOptions,
	type DatabaseRunOptionsInput,
	DEFAULT_DATABASE_RUN_OPTIONS,
	ROW_LIMIT_PROBLEM,
	ROW_LIMIT_TOO_HIGH_PROBLEM,
	toDatabaseRunOptionsInput,
} from "./database-run-options";

vi.mock("@semoss/i18n", () => ({
	useTranslation: () => ({ t: (key: string) => key }),
}));

/** Props for {@link RunOptionsForm}. */
interface RunOptionsFormProps {
	/** Called with the checked run options when the form submits. */
	onRun: (options: DatabaseRunOptions) => void;
}

/** The run options form, holding only the row limit. */
const RunOptionsForm = ({ onRun }: RunOptionsFormProps) => {
	const form = useForm<DatabaseRunOptionsInput, unknown, DatabaseRunOptions>({
		resolver: zodResolver(DATABASE_RUN_OPTIONS_SCHEMA),
		defaultValues: toDatabaseRunOptionsInput(DEFAULT_DATABASE_RUN_OPTIONS),
	});
	return (
		<Form form={form} onSubmit={onRun}>
			<DatabaseRowLimitOption />
			<button type="submit">Run</button>
		</Form>
	);
};

/** Render the form, with the row limit typed in when one is given. */
const renderForm = (rowLimit?: string) => {
	const onRun = vi.fn();
	render(<RunOptionsForm onRun={onRun} />);
	const input = screen.getByTestId("query-row-limit-input");
	if (rowLimit !== undefined) {
		fireEvent.change(input, { target: { value: rowLimit } });
	}
	return { onRun, input };
};

describe("DatabaseRowLimitOption", () => {
	afterEach(() => {
		cleanup();
	});

	test("starts at 10000 rows and runs with them", async () => {
		const { onRun, input } = renderForm();

		expect(input).toHaveValue("10000");
		fireEvent.click(screen.getByRole("button", { name: "Run" }));

		await waitFor(() => expect(onRun).toHaveBeenCalledTimes(1));
		expect(onRun.mock.calls[0][0]).toMatchObject({ rowLimit: 10_000 });
	});

	test("runs with the limit the user types", async () => {
		const { onRun } = renderForm("250,000");

		fireEvent.click(screen.getByRole("button", { name: "Run" }));

		await waitFor(() => expect(onRun).toHaveBeenCalledTimes(1));
		expect(onRun.mock.calls[0][0]).toMatchObject({ rowLimit: 250_000 });
	});

	test("shows no problem until a run is tried", async () => {
		const { onRun, input } = renderForm("abc");

		expect(input).not.toHaveAttribute("aria-invalid", "true");
		expect(screen.queryByText(ROW_LIMIT_PROBLEM)).toBeNull();

		fireEvent.click(screen.getByRole("button", { name: "Run" }));

		expect(await screen.findByText(ROW_LIMIT_PROBLEM)).toBeInTheDocument();
		expect(input).toHaveAttribute("aria-invalid", "true");
		expect(onRun).not.toHaveBeenCalled();
	});

	test("refuses a limit past the most it takes without naming the most", async () => {
		const { onRun } = renderForm("2000000");

		fireEvent.click(screen.getByRole("button", { name: "Run" }));

		expect(
			await screen.findByText(ROW_LIMIT_TOO_HIGH_PROBLEM),
		).toBeInTheDocument();
		expect(onRun).not.toHaveBeenCalled();
		expect(document.body.textContent).not.toMatch(/1[,\s_]?000[,\s_]?000/);
	});
});
