import { cleanup, render, screen } from "@testing-library/react";
import { createMemoryRouter, RouterProvider } from "react-router";
import { afterEach, describe, expect, it, vi } from "vitest";
import { DEFAULT_PLATFORM_THEME, type PlaygroundTheme } from "@semoss/shared";
import { canChooseAgentMode } from "@/features/conversation/agent-mode-choice";
import { useRoot } from "@/hooks/use-root";
import { RootLayout } from "./root-layout";

const mocks = vi.hoisted(() => ({ theme: null as unknown }));

vi.mock("@semoss/shared", async (importOriginal) => ({
	...(await importOriginal<typeof import("@semoss/shared")>()),
	usePlatformTheme: () => ({ raw: mocks.theme }),
}));
afterEach(() => {
	cleanup();
	mocks.theme = null;
});

function RootConsumer() {
	const { root } = useRoot();
	return (
		<>
			<h1>{root.theme.brand.name}</h1>
			<output>
				{String(canChooseAgentMode(root.theme.chat.agentMode))}
			</output>
		</>
	);
}

function renderPlayground(theme: PlaygroundTheme) {
	mocks.theme = theme;
	const router = createMemoryRouter([
		{
			element: <RootLayout />,
			children: [{ path: "/", element: <RootConsumer /> }],
		},
	]);
	render(<RouterProvider router={router} />);
}

describe("Playground initialization", () => {
	it("mounts its provider using the default theme", () => {
		renderPlayground(DEFAULT_PLATFORM_THEME.playground);
		expect(
			screen.getByRole("heading", {
				name: DEFAULT_PLATFORM_THEME.playground.brand.name,
			}),
		).toBeVisible();
		expect(screen.getByRole("status")).toHaveTextContent("false");
	});
	it("applies the configured Playground theme and agent mode choice", () => {
		renderPlayground({
			...DEFAULT_PLATFORM_THEME.playground,
			brand: {
				...DEFAULT_PLATFORM_THEME.playground.brand,
				name: "Team Playground",
			},
			chat: {
				...DEFAULT_PLATFORM_THEME.playground.chat,
				agentMode: "choice",
			},
		});
		expect(
			screen.getByRole("heading", { name: "Team Playground" }),
		).toBeVisible();
		expect(screen.getByRole("status")).toHaveTextContent("true");
	});
});
