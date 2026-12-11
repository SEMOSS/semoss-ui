import { cleanup, render, screen } from "@testing-library/react";
import { MemoryRouter, Route, Routes, useLocation } from "react-router";
import { afterEach, describe, expect, it, vi } from "vitest";
import { LoginPage } from "./login.page";

const mocks = vi.hoisted(() => ({
	status: "UNAUTHENTICATED" as "UNAUTHENTICATED" | "AUTHENTICATED",
	theme: { name: "SEMOSS", includeNameWithLogo: true },
	logo: "/logo.svg",
}));

vi.mock("@semoss/sdk/react", () => ({
	useSession: <T,>(selector: (state: { status: typeof mocks.status }) => T) =>
		selector({ status: mocks.status }),
}));

// the shared form has its own tests; this checks the page around it
vi.mock("@semoss/shared", () => ({
	LoginForm: () => <div data-testid="login-form" />,
}));

vi.mock("@/hooks/use-platform-theme", () => ({
	usePlatformTheme: () => mocks.theme,
}));

vi.mock("@/hooks/use-theme-logo", () => ({
	useThemeLogo: () => mocks.logo,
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
	afterEach(() => {
		cleanup();
		mocks.status = "UNAUTHENTICATED";
		mocks.theme = { name: "SEMOSS", includeNameWithLogo: true };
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
		mocks.theme = { name: "SEMOSS", includeNameWithLogo: false };
		renderLogin();

		expect(screen.getByRole("img", { name: "SEMOSS" })).toBeTruthy();
		expect(screen.queryByText("SEMOSS")).toBeNull();
	});

	it("sends a signed in user back to where they came from", () => {
		mocks.status = "AUTHENTICATED";
		renderLogin();

		expect(screen.getByText("/catalog")).toBeTruthy();
		expect(screen.queryByTestId("login-form")).toBeNull();
	});
});
