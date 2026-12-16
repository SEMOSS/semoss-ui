import { cleanup, render, screen } from "@testing-library/react";
import { createMemoryRouter, RouterProvider } from "react-router";
import { afterEach, describe, expect, it, vi } from "vitest";
import { canChooseAgentMode } from "@/features/conversation/agent-mode-choice";
import { useRoot } from "@/hooks/use-root";
import { InitializedLayout } from "./initialized-layout";

const sdk = vi.hoisted(() => ({
	status: "AUTHENTICATED" as string,
	theme: null as Record<string, unknown> | null,
}));
vi.mock("@semoss/sdk/react", () => ({
	useConfig: <T,>(selector: (state: { theme: unknown }) => T) =>
		selector({ theme: sdk.theme }),
	useSession: <T,>(selector: (state: { status: string }) => T) =>
		selector({ status: sdk.status }),
}));
vi.mock("@semoss/i18n", () => ({
	useTranslation: () => ({ t: (key: string) => key }),
}));
afterEach(() => {
	cleanup();
	sdk.status = "AUTHENTICATED";
	sdk.theme = null;
});

function RootConsumer() {
	const { root } = useRoot();
	return (
		<>
			<h1>{root.theme.name || "Default Playground"}</h1>
			<output>
				{String(canChooseAgentMode(root.theme.featureFlags))}
			</output>
		</>
	);
}

function renderPlayground() {
	const router = createMemoryRouter([
		{
			element: <InitializedLayout />,
			children: [{ path: "/", element: <RootConsumer /> }],
		},
	]);
	render(<RouterProvider router={router} />);
}

describe("Playground initialization", () => {
	it("mounts its provider using defaults when no custom theme exists", () => {
		renderPlayground();
		expect(screen.getByRole("heading")).toBeVisible();
		expect(screen.getByRole("status")).toHaveTextContent("false");
	});
	it("uses defaults when the server theme has no playground entry", () => {
		sdk.theme = { client: { name: "Client" } };
		renderPlayground();
		expect(
			screen.queryByRole("heading", { name: "Client" }),
		).not.toBeInTheDocument();
		expect(screen.getByRole("status")).toHaveTextContent("false");
	});
	it("applies the configured Playground theme and agent mode choice", () => {
		sdk.theme = {
			playground: {
				name: "Team Playground",
				featureFlags: { enableAgentHarness: true },
			},
		};
		renderPlayground();
		expect(
			screen.getByRole("heading", { name: "Team Playground" }),
		).toBeVisible();
		expect(screen.getByRole("status")).toHaveTextContent("true");
	});
	it("waits for the session before rendering any route", () => {
		sdk.status = "INITIALIZING";
		renderPlayground();
		expect(screen.queryByRole("heading")).not.toBeInTheDocument();
	});
	it.each(["UNAUTHENTICATED", "AUTHENTICATED", "ERROR"])(
		"renders the routes once the session is %s",
		(status) => {
			sdk.status = status;
			renderPlayground();
			expect(screen.getByRole("heading")).toBeVisible();
		},
	);
});
