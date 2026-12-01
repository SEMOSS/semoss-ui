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
			{ path: "/twins/persona/interview", element: <p>Persona flow</p> },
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
	expect(run).toHaveBeenCalledWith("BrainFinishSetup();");
	expect(run).not.toHaveBeenCalledWith(
		expect.stringContaining("BrainSyncMail"),
	);
	expect(run).not.toHaveBeenCalledWith(expect.stringContaining("BrainAdmit"));
	expect(screen.getByText("Today screen")).toBeVisible();
});

it("offers an inline Connect Microsoft 365 action on Welcome when not signed in", () => {
	renderWelcome(undefined, false);
	expect(
		screen.getByRole("button", { name: "Connect Microsoft 365" }),
	).toBeEnabled();
});

it("walks through only About you, Writing style, and optional Persona when personalizing first", async () => {
	const run = vi.fn(async (statement: string) => ({
		pixelReturn: [
			{
				output:
					statement === "BrainGetProfile();"
						? {
								role: { value: "Partner" },
								timezone: "America/New_York",
								workingHours: "9:00 AM – 6:00 PM",
								style: { summary: "Concise", confirmed: true },
							}
						: statement ===
								'BrainSaveProfile(profile=[{"style":{"summary":"Direct and warm","source":"you","confirmed":true,"examples":[],"variants":{},"pending":null}}]);'
							? {
									style: {
										summary: "Direct and warm",
										source: "you",
										confirmed: true,
									},
								}
							: {},
				operationType: ["MAP"],
			},
		],
	}));
	const { router, user } = renderWelcome(run);
	await user.click(
		screen.getByRole("button", { name: "Personalize first (optional)" }),
	);
	expect(
		await screen.findByRole("heading", { name: "About you" }),
	).toBeVisible();
	await user.click(screen.getByRole("button", { name: /Save & continue/i }));
	expect(
		await screen.findByRole("heading", { name: "Your writing style" }),
	).toBeVisible();
	await user.click(screen.getByRole("button", { name: "Skip" }));
	expect(
		await screen.findByRole("heading", { name: "Your Persona" }),
	).toBeVisible();
	await user.click(screen.getByRole("button", { name: "Go to Today" }));
	await waitFor(() => expect(router.state.location.pathname).toBe("/"));
	const statements = run.mock.calls.map(([s]) => String(s));
	expect(statements).not.toContain("BrainMailImport");
	expect(statements).not.toContain("BrainMailboxOverview");
	expect(statements).toContain("BrainFinishSetup();");
});
