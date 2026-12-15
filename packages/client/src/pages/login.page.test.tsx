import { cleanup, render, screen } from "@testing-library/react";
import { MemoryRouter, Route, Routes, useLocation } from "react-router";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { type ClientTheme, parsePlatformThemeSection } from "@semoss/shared";
import { LoginPage } from "./login.page";

/**
 * The client's theme with some parts set, over the defaults.
 *
 * @param section - The raw parts to set.
 * @returns The parsed client theme.
 */
function themeWith(section: Record<string, unknown>) {
	return parsePlatformThemeSection("client", section);
}

const mocks = vi.hoisted(() => ({
	status: "UNAUTHENTICATED" as "UNAUTHENTICATED" | "AUTHENTICATED",
	theme: null as unknown as ClientTheme,
	logo: "/logo.svg",
}));

vi.mock("@semoss/sdk/react", () => ({
	useSession: <T,>(selector: (state: { status: typeof mocks.status }) => T) =>
		selector({ status: mocks.status }),
}));

// the shared form has its own tests; this checks the page around it
vi.mock("@semoss/shared", async (importOriginal) => ({
	...(await importOriginal<typeof import("@semoss/shared")>()),
	LoginForm: () => <div data-testid="login-form" />,
	usePlatformTheme: () => ({
		...mocks.theme,
		brand: { ...mocks.theme.brand, logo: mocks.logo },
		mode: "light",
	}),
}));

/** Shows where the redirect landed. */
const Landed = () => <p>{useLocation().pathname}</p>;

/** Open `/login` as if sent there from `/catalog`. */
const renderLogin = () =>
	render(
		<MemoryRouter
			initialEntries={[
				{
					pathname: "/login",
					state: { from: { pathname: "/catalog" } },
				},
			]}
		>
			<Routes>
				<Route path="/login" element={<LoginPage />} />
				<Route path="*" element={<Landed />} />
			</Routes>
		</MemoryRouter>,
	);

describe("LoginPage", () => {
	beforeEach(() => {
		mocks.theme = themeWith({});
	});

	afterEach(() => {
		cleanup();
		mocks.status = "UNAUTHENTICATED";
	});

	it("shows the shared sign in screen with the theme's logo and name", () => {
		renderLogin();

		expect(screen.getByTestId("login-form")).toBeTruthy();
		expect(
			screen.getByRole("img", { name: "SEMOSS" }).getAttribute("src"),
		).toBe("/logo.svg");
		expect(screen.getByText("SEMOSS")).toBeTruthy();
	});

	it("leaves the name out when the theme hides it", () => {
		mocks.theme = themeWith({ featureFlags: { showNameWithLogo: false } });
		renderLogin();

		expect(screen.getByRole("img", { name: "SEMOSS" })).toBeTruthy();
		expect(screen.queryByText("SEMOSS")).toBeNull();
	});

	it("shows the theme's sign-in heading and message", () => {
		mocks.theme = themeWith({
			login: {
				title: "Welcome back",
				message: "<p>Use your work account</p>",
			},
		});
		renderLogin();

		expect(
			screen.getByRole("heading", { name: "Welcome back" }),
		).toBeTruthy();
		expect(screen.getByText("Use your work account")).toBeTruthy();
	});

	it("sends a signed in user back to where they came from", () => {
		mocks.status = "AUTHENTICATED";
		renderLogin();

		expect(screen.getByText("/catalog")).toBeTruthy();
		expect(screen.queryByTestId("login-form")).toBeNull();
	});
});
