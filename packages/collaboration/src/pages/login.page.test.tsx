import { cleanup, render, screen } from "@testing-library/react";
import { createMemoryRouter } from "react-router";
import { RouterProvider } from "react-router/dom";
import { afterEach, expect, it, vi } from "vitest";
import {
	type CollaborationTheme,
	parsePlatformThemeSection,
} from "@semoss/shared";
import { LoginPage } from "./login.page";

type Status = "INITIALIZING" | "UNAUTHENTICATED" | "AUTHENTICATED" | "ERROR";

const mocks = vi.hoisted(() => ({
	status: "INITIALIZING" as Status,
	theme: null as CollaborationTheme | null,
}));

// the page reads only the session's status
vi.mock("@semoss/sdk/react", () => ({
	useSession: <T,>(selector: (state: { status: Status }) => T): T =>
		selector({ status: mocks.status }),
}));

// the form has its own tests in @semoss/shared; the theme is each test's, the defaults until set
vi.mock("@semoss/shared", async (importOriginal) => {
	const actual = await importOriginal<typeof import("@semoss/shared")>();
	return {
		...actual,
		LoginForm: () => <p>Login form</p>,
		usePlatformTheme: () =>
			mocks.theme ?? actual.DEFAULT_PLATFORM_THEME.collaboration,
	};
});

/** Render the login page as reached from `/work`. */
function renderLogin() {
	const router = createMemoryRouter(
		[
			{ path: "/login", element: <LoginPage /> },
			{ path: "/work", element: <p>Work page</p> },
		],
		{
			initialEntries: [
				{ pathname: "/login", state: { target: "/work" } },
			],
		},
	);
	render(<RouterProvider router={router} />);
	return router;
}

afterEach(() => {
	cleanup();
	mocks.theme = null;
});

it("waits for the session's config before showing the form", () => {
	mocks.status = "INITIALIZING";
	renderLogin();

	expect(screen.getByRole("status")).toBeInTheDocument();
	expect(screen.queryByText("Login form")).not.toBeInTheDocument();
});

it.each(["UNAUTHENTICATED", "ERROR"] as const)(
	"shows the form when the session is %s",
	(status) => {
		mocks.status = status;
		renderLogin();

		// the logo is a drawing, so the page's name reaches a screen reader through this heading
		expect(
			screen.getByRole("heading", { level: 2, name: "Collaboration" }),
		).toBeInTheDocument();
		expect(screen.getByText("Login form")).toBeInTheDocument();
	},
);

it("returns a signed in user to where they were going", async () => {
	mocks.status = "AUTHENTICATED";
	const router = renderLogin();

	expect(await screen.findByText("Work page")).toBeInTheDocument();
	expect(router.state.location.pathname).toBe("/work");
});

it("shows the theme's sign-in heading and message in the card above the form", () => {
	mocks.status = "UNAUTHENTICATED";
	mocks.theme = parsePlatformThemeSection("collaboration", {
		brand: { name: "Acme.Work" },
		login: {
			title: "Welcome to Acme",
			message: "<p>Use your Acme account.</p>",
		},
	});
	render(
		<RouterProvider
			router={createMemoryRouter([{ path: "/", element: <LoginPage /> }])}
		/>,
	);

	expect(
		screen.getByRole("heading", { level: 2, name: "Acme.Work" }),
	).toBeInTheDocument();
	const title = screen.getByRole("heading", { name: "Welcome to Acme" });
	const message = screen.getByText("Use your Acme account.");
	const form = screen.getByText("Login form");
	// heading, then message, then the form, all in the card
	const card = form.closest('[data-slot="card"]');
	expect(card).toContainElement(title);
	expect(card).toContainElement(message);
	expect(
		title.compareDocumentPosition(form) & Node.DOCUMENT_POSITION_FOLLOWING,
	).toBeTruthy();
});
