import {
	cleanup,
	fireEvent,
	render,
	screen,
	waitFor,
	within,
} from "@testing-library/react";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import {
	getManagedTeamTotalLimit,
	getTeamTotalLimit,
	type ModelUsageLimit,
	setTeamTotalLimit,
} from "@semoss/sdk";
import { TeamTotalBar } from "./team-total-bar";

vi.mock("@semoss/sdk", async (importOriginal) => ({
	...(await importOriginal<typeof import("@semoss/sdk")>()),
	getManagedTeamTotalLimit: vi.fn(),
	getTeamTotalLimit: vi.fn(),
	setTeamTotalLimit: vi.fn(),
}));

/** 100 tokens a minute, and a thousand dollars a day */
const TOTAL: ModelUsageLimit = {
	unlimited: false,
	rules: [
		{ metric: "TOKENS", amount: 100, window: "MINUTE", counts: "SHARED" },
		{
			metric: "COST",
			amount: 1_000_000_000,
			window: "DAY",
			counts: "SHARED",
		},
	],
};

const MANAGERS_NOTE = "Only admins can change the Team Total.";

/** The button that changes the total */
const findEditButton = () =>
	screen.findByRole("button", { name: /^Team Total:/ });

describe("TeamTotalBar", () => {
	beforeEach(() => {
		vi.mocked(getTeamTotalLimit).mockReset().mockResolvedValue(TOTAL);
		vi.mocked(getManagedTeamTotalLimit)
			.mockReset()
			.mockResolvedValue(TOTAL);
		vi.mocked(setTeamTotalLimit).mockReset().mockResolvedValue(null);
		vi.stubGlobal(
			"ResizeObserver",
			class {
				observe() {}
				unobserve() {}
				disconnect() {}
			},
		);
	});

	afterEach(() => {
		cleanup();
		vi.unstubAllGlobals();
	});

	it("shows an admin the total, as the button that changes it", async () => {
		render(<TeamTotalBar id="Data" type="MICROSOFT" admin />);

		// it is loading, not undefined, until it is read
		expect(screen.getByText("Loading...")).toBeInTheDocument();
		expect(screen.queryByText("No Limit Defined")).not.toBeInTheDocument();
		expect(await findEditButton()).toHaveTextContent(
			/100 tokens a minute.*and.*\$1,000 a day/,
		);
		expect(getTeamTotalLimit).toHaveBeenCalledExactlyOnceWith(
			"Data",
			"MICROSOFT",
		);
		expect(getManagedTeamTotalLimit).not.toHaveBeenCalled();
		expect(screen.queryByText(MANAGERS_NOTE)).not.toBeInTheDocument();
	});

	it("shows a manager the total the admin set, with why they cannot change it", async () => {
		render(<TeamTotalBar id="Data" type="CUSTOM" admin={false} />);

		expect(
			await screen.findByText(/100 tokens a minute/),
		).toBeInTheDocument();
		expect(screen.getByText(/\$1,000 a day/)).toBeInTheDocument();
		expect(screen.getByText(MANAGERS_NOTE)).toBeInTheDocument();
		expect(
			screen.queryByRole("button", { name: /^Team Total:/ }),
		).not.toBeInTheDocument();
		// an admin endpoint would refuse a manager
		expect(getManagedTeamTotalLimit).toHaveBeenCalledExactlyOnceWith(
			"Data",
		);
		expect(getTeamTotalLimit).not.toHaveBeenCalled();
	});

	it("tells a manager that no total is defined", async () => {
		vi.mocked(getManagedTeamTotalLimit).mockResolvedValue(null);
		render(<TeamTotalBar id="Data" type="CUSTOM" admin={false} />);

		expect(await screen.findByText("No Limit Defined")).toBeInTheDocument();
	});

	it("changes the total in a dialog, and shows the one the backend saved", async () => {
		render(<TeamTotalBar id="Data" type="CUSTOM" admin />);

		fireEvent.click(await findEditButton());
		const dialog = await screen.findByRole("dialog", {
			name: "Team Total",
		});
		fireEvent.click(
			within(dialog).getByRole("radio", {
				name: "usageLimit.modes.notDefined",
			}),
		);
		fireEvent.click(
			within(dialog).getByRole("button", { name: "Save Limit" }),
		);

		await waitFor(async () =>
			expect(await findEditButton()).toHaveTextContent(
				"No Limit Defined",
			),
		);
		expect(setTeamTotalLimit).toHaveBeenCalledExactlyOnceWith(
			"Data",
			"CUSTOM",
			null,
		);
		expect(
			screen.queryByRole("heading", { name: "Team Total" }),
		).not.toBeInTheDocument();
	});

	it("keeps the dialog open with the reason when the save is refused", async () => {
		vi.mocked(setTeamTotalLimit).mockRejectedValue(
			new Error("Team Data does not exist"),
		);
		render(<TeamTotalBar id="Data" type="CUSTOM" admin />);

		fireEvent.click(await findEditButton());
		fireEvent.click(
			await screen.findByRole("button", { name: "Save Limit" }),
		);

		expect(
			await screen.findByText("Team Data does not exist"),
		).toBeInTheDocument();
		expect(
			screen.getByRole("heading", { name: "Team Total" }),
		).toBeInTheDocument();
	});

	it("says why the total could not be read, and reads it again on Try Again", async () => {
		vi.mocked(getTeamTotalLimit).mockRejectedValueOnce(
			new Error("The database is not available"),
		);
		render(<TeamTotalBar id="Data" type="CUSTOM" admin />);

		expect(await screen.findByRole("alert")).toHaveTextContent(
			"The Team Total could not be read. The database is not available",
		);
		expect(screen.queryByText("No Limit Defined")).not.toBeInTheDocument();

		fireEvent.click(screen.getByRole("button", { name: "Try Again" }));

		expect(await findEditButton()).toBeInTheDocument();
		expect(screen.queryByRole("alert")).not.toBeInTheDocument();
	});
});
