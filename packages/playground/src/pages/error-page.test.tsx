import { fireEvent, render, screen } from "@testing-library/react";
import { createMemoryRouter, RouterProvider } from "react-router";
import { afterEach, beforeEach, expect, test, vi } from "vitest";
import { DEFAULT_PLATFORM_THEME } from "@semoss/shared";
import { ThemeProvider } from "@semoss/ui/theme-provider";
import { AuthenticatedLayout } from "./authenticated-layout";
import { ErrorPage } from "./error-page";

const mocks = vi.hoisted(() => ({
	session: {
		status: "ERROR" as string,
		refresh: vi.fn(),
	},
	theme: null as unknown,
}));

vi.mock("@semoss/i18n", () => ({
	useTranslation: () => ({ t: (key: string) => key }),
}));
vi.mock("@semoss/sdk/react", () => ({
	useSession: <T,>(selector: (state: typeof mocks.session) => T) =>
		selector(mocks.session),
	useSessionRetry: () => ({
		isRetrying: false,
		retry: mocks.session.refresh,
	}),
}));
vi.mock("@semoss/shared", async (importOriginal) => ({
	...(await importOriginal<typeof import("@semoss/shared")>()),
	usePlatformTheme: () => mocks.theme,
}));

beforeEach(() => {
	mocks.theme = DEFAULT_PLATFORM_THEME.playground;
	mocks.session.status = "ERROR";
	mocks.session.refresh.mockResolvedValue(undefined);
	vi.stubGlobal(
		"matchMedia",
		vi.fn(() => ({
			matches: false,
			addEventListener: vi.fn(),
			removeEventListener: vi.fn(),
		})),
	);
});
afterEach(() => {
	vi.unstubAllGlobals();
	vi.resetAllMocks();
});

const renderGate = () => {
	const router = createMemoryRouter(
		[
			{ path: "/login", element: <h1>Login</h1> },
			{
				element: <AuthenticatedLayout />,
				children: [{ path: "/", element: <h1>Home</h1> }],
			},
		],
		{ initialEntries: ["/"] },
	);
	render(
		<ThemeProvider defaultTheme="light">
			<RouterProvider router={router} />
		</ThemeProvider>,
	);
};

test("a session that cannot be read shows the error with a Retry that reads it again", async () => {
	renderGate();
	expect(
		screen.getByRole("heading", { name: "studio.errorTitle" }),
	).toBeVisible();
	// home would land on the same error, so only Retry is offered
	expect(
		screen.queryByRole("button", { name: "studio.backHome" }),
	).not.toBeInTheDocument();
	fireEvent.click(screen.getByRole("button", { name: "studio.retry" }));
	expect(mocks.session.refresh).toHaveBeenCalledTimes(1);
	expect(
		await screen.findByRole("button", { name: "studio.retry" }),
	).toBeEnabled();
});

test("a signed out session goes to the login page", async () => {
	mocks.session.status = "UNAUTHENTICATED";
	renderGate();
	expect(await screen.findByRole("heading", { name: "Login" })).toBeVisible();
});

test("a signed in session renders its route", () => {
	mocks.session.status = "AUTHENTICATED";
	renderGate();
	expect(screen.getByRole("heading", { name: "Home" })).toBeVisible();
});

test("renders the root route error boundary with refresh", async () => {
	const router = createMemoryRouter([
		{ path: "/home", element: <h1>Home</h1> },
		{
			path: "/",
			loader: () => {
				throw new Error("Route failed");
			},
			hydrateFallbackElement: <p>Loading</p>,
			errorElement: <ErrorPage />,
		},
	]);
	const { container } = render(
		<ThemeProvider defaultTheme="light">
			<RouterProvider router={router} />
		</ThemeProvider>,
	);
	expect(
		await screen.findByRole("heading", { name: "studio.errorTitle" }),
	).toBeVisible();
	expect(
		screen.getByRole("button", { name: "studio.refresh" }),
	).toBeEnabled();
	// the route that failed is the home page, so there is nowhere to go back to
	expect(
		screen.queryByRole("button", { name: "studio.backHome" }),
	).toBeNull();
	// no theme illustration, so the shared built-in light and dark drawings show
	expect(container.querySelectorAll("img")).toHaveLength(2);
});

test.each(["light", "dark"] as const)(
	"shows the theme's %s illustration for inner errors, leaving navigation to the app bar",
	async (theme) => {
		const defaults = DEFAULT_PLATFORM_THEME.playground;
		// the hook picks the mode's illustration (its own tests cover that); the page shows it
		mocks.theme = {
			...defaults,
			background: {
				...defaults.background,
				illustrations: {
					...defaults.background.illustrations,
					error: `/error-${theme}.png`,
				},
			},
		};
		const router = createMemoryRouter([
			{
				path: "/",
				element: <ErrorPage isInnerComponent />,
			},
		]);
		render(
			<ThemeProvider defaultTheme={theme}>
				<RouterProvider router={router} />
			</ThemeProvider>,
		);
		expect(screen.getByAltText("")).toHaveAttribute(
			"src",
			`/error-${theme}.png`,
		);
		// the app bar's menu button opens the navigation, so the page has no toggle of its own
		expect(
			screen.queryByRole("button", { name: "Toggle Sidebar" }),
		).toBeNull();
	},
);
