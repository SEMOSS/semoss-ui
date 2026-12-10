import {
	cleanup,
	fireEvent,
	render,
	screen,
	waitFor,
} from "@testing-library/react";
import {
	afterAll,
	afterEach,
	beforeAll,
	describe,
	expect,
	test,
	vi,
} from "vitest";
import {
	DEFAULT_DATABASE_RUN_OPTIONS,
	ROW_LIMIT_PROBLEM,
} from "./database-run-options";
import {
	DatabaseRunOptionsControl,
	type DatabaseRunOptionsControlProps,
} from "./database-run-options-control";

vi.mock("@semoss/i18n", () => ({
	useTranslation: () => ({ t: (key: string) => key }),
}));

/** Render the gear for a relational database on the default options, with any props given. */
const renderControl = (props: Partial<DatabaseRunOptionsControlProps> = {}) => {
	const onApply = vi.fn();
	render(
		<DatabaseRunOptionsControl
			options={DEFAULT_DATABASE_RUN_OPTIONS}
			offered={{ transaction: true, raw: false }}
			onApply={onApply}
			{...props}
		/>,
	);
	return { onApply };
};

/** Press the gear, which opens the options. */
const openOptions = () => {
	fireEvent.click(screen.getByTestId("query-run-options-btn"));
};

/** Type into the row limit field. */
const typeRowLimit = (value: string) => {
	fireEvent.change(screen.getByTestId("query-row-limit-input"), {
		target: { value },
	});
};

beforeAll(() => {
	vi.stubGlobal(
		"ResizeObserver",
		class {
			observe() {}
			unobserve() {}
			disconnect() {}
		},
	);
});

afterAll(() => {
	vi.unstubAllGlobals();
});

describe("DatabaseRunOptionsControl", () => {
	afterEach(() => {
		cleanup();
	});

	test("applies the checked options and closes", async () => {
		const { onApply } = renderControl();

		openOptions();
		typeRowLimit("50,000");
		fireEvent.click(
			screen.getByRole("radio", { name: "query.options.commit.one" }),
		);
		fireEvent.change(
			await screen.findByTestId("query-transaction-timeout-input"),
			{ target: { value: "30" } },
		);
		fireEvent.click(screen.getByTestId("query-run-options-apply-btn"));

		await waitFor(() => expect(onApply).toHaveBeenCalledTimes(1));
		expect(onApply).toHaveBeenCalledWith({
			isOneTransaction: true,
			timeoutSeconds: 30,
			rowLimit: 50_000,
			raw: true,
		});
		await waitFor(() =>
			expect(screen.queryByTestId("query-run-options")).toBeNull(),
		);
	});

	test("keeps the options it had when closed with Cancel", async () => {
		const { onApply } = renderControl();

		openOptions();
		typeRowLimit("500");
		fireEvent.click(screen.getByTestId("query-run-options-cancel-btn"));
		await waitFor(() =>
			expect(screen.queryByTestId("query-run-options")).toBeNull(),
		);
		openOptions();

		expect(screen.getByTestId("query-row-limit-input")).toHaveValue(
			"10000",
		);
		expect(onApply).not.toHaveBeenCalled();
	});

	test("shows a refused value's problem and stays open until it is fixed", async () => {
		const { onApply } = renderControl();

		openOptions();
		expect(screen.queryByText(ROW_LIMIT_PROBLEM)).toBeNull();
		typeRowLimit("abc");
		fireEvent.click(screen.getByTestId("query-run-options-apply-btn"));

		expect(await screen.findByText(ROW_LIMIT_PROBLEM)).toBeInTheDocument();
		expect(screen.getByTestId("query-run-options")).toBeInTheDocument();
		expect(onApply).not.toHaveBeenCalled();

		fireEvent.click(screen.getByTestId("query-run-options-cancel-btn"));
		await waitFor(() =>
			expect(screen.queryByTestId("query-run-options")).toBeNull(),
		);
		openOptions();

		expect(screen.queryByText(ROW_LIMIT_PROBLEM)).toBeNull();
		expect(screen.getByTestId("query-row-limit-input")).toHaveValue(
			"10000",
		);
	});

	test("opens on the options the panel runs with", () => {
		renderControl({
			options: {
				isOneTransaction: true,
				timeoutSeconds: 45,
				rowLimit: 2_500,
				raw: true,
			},
		});

		openOptions();

		expect(screen.getByTestId("query-row-limit-input")).toHaveValue("2500");
		expect(
			screen.getByTestId("query-transaction-timeout-input"),
		).toHaveValue("45");
		expect(
			screen.getByRole("radio", { name: "query.options.commit.one" }),
		).toHaveAttribute("aria-checked", "true");
	});

	test("marks the gear only when a run would not use the defaults", () => {
		renderControl();

		expect(
			screen.getByRole("button", { name: "query.options.button" }),
		).toBeInTheDocument();
		expect(screen.queryByTestId("query-run-options-changed")).toBeNull();

		cleanup();
		renderControl({
			options: { ...DEFAULT_DATABASE_RUN_OPTIONS, rowLimit: 500 },
		});

		expect(
			screen.getByRole("button", { name: "query.options.buttonChanged" }),
		).toBeInTheDocument();
		expect(
			screen.getByTestId("query-run-options-changed"),
		).toBeInTheDocument();
	});

	test("shows only the options the database takes", async () => {
		const { onApply } = renderControl({
			offered: { transaction: false, raw: true },
		});

		openOptions();

		expect(screen.queryByTestId("query-commit-mode")).toBeNull();
		fireEvent.click(screen.getByTestId("sparql-raw-switch"));
		fireEvent.click(screen.getByTestId("query-run-options-apply-btn"));

		await waitFor(() => expect(onApply).toHaveBeenCalledTimes(1));
		expect(onApply).toHaveBeenCalledWith({
			...DEFAULT_DATABASE_RUN_OPTIONS,
			raw: false,
		});
	});

	test("cannot be opened while the script runs", () => {
		renderControl({ disabled: true });

		expect(screen.getByTestId("query-run-options-btn")).toBeDisabled();
	});
});
