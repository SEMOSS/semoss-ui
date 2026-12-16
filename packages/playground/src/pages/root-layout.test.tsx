import { cleanup, render, screen } from "@testing-library/react";
import { afterEach, describe, expect, it, vi } from "vitest";
import { PlatformTheme } from "@semoss/shared";
import { useRoot } from "@/hooks/use-root";
import { Router } from "./router";

const sdk = vi.hoisted(() => ({
	status: "AUTHENTICATED",
	theme: null as Record<string, unknown> | null,
}));
vi.mock("@semoss/sdk/react", async (original) => ({
	...(await original<typeof import("@semoss/sdk/react")>()),
	useConfig: <T,>(
		selector: (state: { status: string; theme: unknown }) => T,
	) => selector({ status: "READY", theme: sdk.theme }),
	useSession: <T,>(selector: (state: { status: string }) => T) =>
		selector({ status: sdk.status }),
}));

// Keep the real router and root layout, with a single route that reads the
// same theme as the composer without loading a room.
vi.mock("./routes", async () => {
	const { RootLayout } = await import("./root-layout");
	return {
		routes: [
			{
				Component: RootLayout,
				children: [{ path: "/", Component: RootConsumer }],
			},
		],
	};
});

afterEach(() => {
	cleanup();
	sdk.status = "AUTHENTICATED";
	sdk.theme = null;
});

function RootConsumer() {
	const { root } = useRoot();
	return (
		<>
			<h1>{root.theme.brand.name}</h1>
			<output>{root.theme.chat.agentMode}</output>
		</>
	);
}

const renderPlayground = () =>
	render(
		<PlatformTheme app="playground">
			<Router />
		</PlatformTheme>,
	);

describe("Playground initialization", () => {
	it("mounts its provider using defaults when no custom theme exists", () => {
		renderPlayground();
		expect(
			screen.getByRole("heading", { name: "Playground" }),
		).toBeVisible();
		expect(screen.getByRole("status")).toHaveTextContent("off");
	});
	it("resets a theme from before version 1 to the defaults", () => {
		sdk.theme = {
			playground: {
				name: "Team Playground",
				featureFlags: { enableAgentHarness: true },
			},
		};
		renderPlayground();
		expect(
			screen.getByRole("heading", { name: "Playground" }),
		).toBeVisible();
		expect(screen.getByRole("status")).toHaveTextContent("off");
	});
	it("uses defaults when the server theme has no playground entry", () => {
		sdk.theme = { version: 1, client: { brand: { name: "Client" } } };
		renderPlayground();
		expect(
			screen.getByRole("heading", { name: "Playground" }),
		).toBeVisible();
	});
	it("applies the configured Playground theme and agent mode", () => {
		sdk.theme = {
			version: 1,
			playground: {
				brand: { name: "Team Playground" },
				chat: { agentMode: "choice" },
			},
		};
		renderPlayground();
		expect(
			screen.getByRole("heading", { name: "Team Playground" }),
		).toBeVisible();
		expect(screen.getByRole("status")).toHaveTextContent("choice");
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
			expect(
				screen.getByRole("heading", { name: "Playground" }),
			).toBeVisible();
		},
	);
});
