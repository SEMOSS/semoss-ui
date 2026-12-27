import { cleanup, render, screen, waitFor } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { createMemoryRouter } from "react-router";
import { RouterProvider } from "react-router/dom";
import { afterEach, expect, it, vi } from "vitest";
import type { InsightActions } from "@/lib/pixel";
import { LiveOnboarding } from "./live-onboarding";

afterEach(() => {
	cleanup();
	vi.restoreAllMocks();
});

function renderWelcome(
	run: (statement: string) => Promise<unknown> = vi.fn(async () => ({
		pixelReturn: [{ output: {}, operationType: ["MAP"] }],
	})),
	initialMicrosoftSignedIn = true,
) {
	const router = createMemoryRouter(
		[
			{
				path: "/onboarding",
				element: (
					<LiveOnboarding
						actions={{ run } as unknown as InsightActions}
						initialMicrosoftSignedIn={initialMicrosoftSignedIn}
					/>
				),
			},
			{ path: "/", element: <p>Today screen</p> },
			{ path: "/persona/interview", element: <p>Persona flow</p> },
			{ path: "/persona", element: <p>Persona editor</p> },
		],
		{ initialEntries: ["/onboarding"] },
	);
	render(<RouterProvider router={router} />);
	return { router, run, user: userEvent.setup() };
}

it("lets a live-mode user go straight to Today with BrainFinishSetup and zero mail import", async () => {
	const { router, run, user } = renderWelcome();
	expect(
		screen.getByRole("heading", { name: "Ready when you are." }),
	).toBeVisible();
	await user.click(
		screen.getByRole("button", { name: "Go straight to Today" }),
	);
	await waitFor(() => expect(router.state.location.pathname).toBe("/"));
	// finishing starts the notes setup run first, then closes setup
	expect(run).toHaveBeenCalledTimes(2);
	expect(run).toHaveBeenNthCalledWith(1, "WorkStartNotesSetup();");
	expect(run).toHaveBeenNthCalledWith(2, "BrainFinishSetup();");
	expect(await screen.findByText("Today screen")).toBeVisible();
});

it("offers an inline Connect Microsoft 365 action on Welcome when not signed in", () => {
	renderWelcome(undefined, false);
	expect(
		screen.getByRole("button", { name: "Connect Microsoft 365" }),
	).toBeEnabled();
});

it("walks through About you and Your Style without any separate Writing style step", async () => {
	const run = vi.fn(async (statement: string) => ({
		pixelReturn: [
			{
				output:
					statement === "BrainGetProfile();"
						? {
								role: { value: "Partner" },
								timezone: "America/New_York",
								workingHours: "9:00 AM - 6:00 PM",
							}
						: {},
				operationType: ["MAP"],
			},
		],
	}));
	const { router, user } = renderWelcome(run);
	await user.click(screen.getByRole("button", { name: "Set Up Your Style" }));
	expect(
		await screen.findByRole("heading", { name: "About you" }),
	).toBeVisible();
	await user.click(screen.getByRole("button", { name: /Save & continue/i }));
	expect(
		await screen.findByRole("heading", { name: "Your Style" }),
	).toBeVisible();
	expect(
		screen.getByRole("button", { name: "Start the interview" }),
	).toBeVisible();
	expect(
		screen.getByRole("button", { name: "Write it by hand" }),
	).toBeVisible();
	await user.click(
		screen.getByRole("button", { name: "Finish and go to Today" }),
	);
	await waitFor(() => expect(router.state.location.pathname).toBe("/"));
	const statements = run.mock.calls.map(([s]) => String(s));
	expect(statements).not.toContain("BrainMailImport");
	expect(statements).not.toContain("BrainMailboxOverview");
	expect(statements).not.toContain("BrainLearnStyle();");
	expect(statements).toContain("BrainFinishSetup();");
});

it("routes Start the interview and Write it by hand from Your Style after finishing setup", async () => {
	const first = renderWelcome();
	await first.user.click(
		screen.getByRole("button", { name: "Set Up Your Style" }),
	);
	await first.user.click(await screen.findByRole("button", { name: "Skip" }));
	await first.user.click(
		await screen.findByRole("button", { name: "Start the interview" }),
	);
	await waitFor(() =>
		expect(first.router.state.location.pathname).toBe("/persona/interview"),
	);

	cleanup();
	const second = renderWelcome();
	await second.user.click(
		screen.getByRole("button", { name: "Set Up Your Style" }),
	);
	await second.user.click(
		await screen.findByRole("button", { name: "Skip" }),
	);
	await second.user.click(
		await screen.findByRole("button", { name: "Write it by hand" }),
	);
	await waitFor(() =>
		expect(second.router.state.location.pathname).toBe("/persona"),
	);
});
