import { render, screen } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import type { CSSProperties } from "react";
import { MemoryRouter } from "react-router";
import { afterEach, beforeEach, expect, test, vi } from "vitest";
import type { GlobalNavProps } from "@/components/common/global-nav";
import {
	mergePlaygroundTheme,
	withPlaygroundDefaults,
} from "@/stores/root/playground-theme";
import { MainLayout } from "./main-layout";

// Keep the real layout and UI primitives; isolate network-backed children.
vi.mock("@semoss/i18n", () => ({
	useTranslation: () => ({ t: (key: string) => key }),
}));
const theme = vi.hoisted(() => ({ current: null as unknown }));
vi.mock("@/hooks/use-playground-theme", () => ({
	usePlaygroundTheme: () => theme.current,
}));
vi.mock("@/stores/chat/chat.store", () => ({
	ChatStore: class {
		initialize = vi.fn();
		embeddedPageMap = {};
	},
}));
vi.mock("@/components/room/panels", () => ({ ROOM_PANEL_COMPONENTS: {} }));
// the drawer reports the state the layout hands it
vi.mock("@/components/common/global-nav", () => ({
	GlobalNav: ({ pinned, open }: GlobalNavProps) => (
		<div
			data-testid="global-nav"
			data-pinned={String(pinned)}
			data-open={String(open)}
		/>
	),
}));
vi.mock("@/components/common/global-footer", () => ({
	GlobalFooter: () => null,
}));
vi.mock("@/components/common/global-dialog", () => ({
	GlobalDialog: () => null,
}));
vi.mock("@/components/common/landing-tour", () => ({
	LandingTour: () => null,
}));

beforeEach(() => {
	localStorage.clear();
	vi.stubGlobal(
		"matchMedia",
		vi.fn(() => ({
			matches: false,
			addEventListener: vi.fn(),
			removeEventListener: vi.fn(),
		})),
	);
});
afterEach(() => vi.unstubAllGlobals());

test.each([
	{ name: "default", style: {} },
	{ name: "custom", style: { padding: 8 } },
] satisfies { name: string; style: CSSProperties }[])(
	"renders $name theme overrides without freezing the theme",
	({ style }) => {
		const defaults = withPlaygroundDefaults(null);
		const overrides: CSSProperties = { ...style };
		theme.current = mergePlaygroundTheme(defaults, {
			overrides: { "main-layout": overrides },
		});
		render(
			<MemoryRouter>
				<MainLayout />
			</MemoryRouter>,
		);
		const layout = screen.getByTestId("main-layout");
		expect(layout).toBeVisible();
		expect(
			screen.queryByRole("navigation", { name: /breadcrumb/i }),
		).not.toBeInTheDocument();
		expect(
			screen.queryByRole("button", { name: /toggle sidebar/i }),
		).not.toBeInTheDocument();
		// the navigation starts pinned, so the bar has no button to open it
		expect(screen.getByTestId("global-nav")).toHaveAttribute(
			"data-pinned",
			"true",
		);
		expect(
			screen.queryByRole("button", { name: "actions.openNavigation" }),
		).not.toBeInTheDocument();
		// the app bar heads the page, inside main so the scene shows through both
		expect(
			layout.querySelector('[data-slot="layout-app-bar"]'),
		).toBeInTheDocument();
		expect(layout.tagName).toBe("MAIN");
		expect(layout.style.padding).toBe(style.padding ? "8px" : "");
		// React freezes style props in development; the theme's own copy stays
		// mutable for whoever else reads it
		expect(Object.isFrozen(overrides)).toBe(false);
	},
);

test("unpinned, the bar's menu button opens the drawer over the page", async () => {
	localStorage.setItem(
		"smss--sidebar--isPinned",
		JSON.stringify({ state: false }),
	);
	theme.current = withPlaygroundDefaults(null);
	const user = userEvent.setup();
	render(
		<MemoryRouter>
			<MainLayout />
		</MemoryRouter>,
	);
	const nav = screen.getByTestId("global-nav");
	expect(nav).toHaveAttribute("data-pinned", "false");
	expect(nav).toHaveAttribute("data-open", "false");
	await user.click(
		screen.getByRole("button", { name: "actions.openNavigation" }),
	);
	expect(nav).toHaveAttribute("data-open", "true");
});
