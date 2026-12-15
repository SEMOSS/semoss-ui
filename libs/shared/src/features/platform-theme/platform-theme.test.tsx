import { act, cleanup, render, screen } from "@testing-library/react";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { PlatformTheme } from "./platform-theme";
import type { CollaborationTheme } from "./platform-theme.types";
import { parsePlatformAppTheme } from "./platform-theme-schema";
import { usePlatformTheme } from "./use-platform-theme";
import { usePlatformThemePreview } from "./use-platform-theme-preview";

type Status = "IDLE" | "LOADING" | "READY" | "ERROR";

const mocks = vi.hoisted(() => ({
	config: {
		status: "LOADING" as Status,
		config: null as object | null,
		theme: null as unknown,
	},
	listeners: new Set<() => void>(),
	setTheme: vi.fn(),
}));

vi.mock("@semoss/sdk/react", async () => {
	const { useSyncExternalStore } = await import("react");
	return {
		useConfig: <T,>(select: (state: typeof mocks.config) => T) =>
			useSyncExternalStore(
				(listener) => {
					mocks.listeners.add(listener);
					return () => mocks.listeners.delete(listener);
				},
				() => select(mocks.config),
			),
	};
});
vi.mock("@semoss/ui/theme-provider", () => ({
	useTheme: () => ({ resolvedTheme: "light", setTheme: mocks.setTheme }),
}));

/** Change the mocked config and tell its readers. */
const setConfig = (next: Partial<typeof mocks.config>) => {
	act(() => {
		mocks.config = { ...mocks.config, ...next };
		for (const listener of mocks.listeners) listener();
	});
};

/** The preview setter the mounted gate handed out, as the theme editor takes it. */
let preview: (theme: CollaborationTheme | null) => void = () => {};

/** Read the theme's name, as an app's views do, and keep the gate's preview setter. */
const Name = () => {
	preview = usePlatformThemePreview<"collaboration">();
	return <p>{usePlatformTheme().brand.name}</p>;
};

/** Mount the gate for the collaboration app; `css` reads the stylesheet it added to `<head>`. */
const mount = () => {
	const view = render(
		<PlatformTheme app="collaboration">
			<Name />
		</PlatformTheme>,
	);
	return {
		css: () =>
			document.head.querySelector('style[data-slot="platform-theme"]')
				?.textContent ?? null,
		unmount: view.unmount,
	};
};

/** A version 2 platform theme with only the collaboration app's theme given. */
const theme = (collaboration: Record<string, unknown>) => ({
	version: 2,
	collaboration,
});

describe("PlatformTheme", () => {
	beforeEach(() => {
		mocks.config = { status: "LOADING", config: null, theme: null };
		document.title = "Loading";
		mocks.setTheme.mockClear();
	});
	afterEach(() => {
		cleanup();
	});

	it("applies and renders nothing until the config is read", () => {
		const { css } = mount();
		expect(screen.queryByRole("paragraph")).toBeNull();
		expect(css()).toBeNull();
		expect(document.title).toBe("Loading");
		expect(document.documentElement.dataset.platformTheme).toBeUndefined();
	});

	it("renders the app with the server's theme once the config is read", () => {
		mount();
		setConfig({
			status: "READY",
			config: {},
			theme: theme({ brand: { name: "Acme" } }),
		});
		expect(screen.getByText("Acme")).toBeTruthy();
		expect(document.title).toBe("Acme");
		expect(document.documentElement.dataset.platformTheme).toBe("");
	});

	it("opens with the defaults when the config cannot be read", () => {
		mount();
		setConfig({ status: "ERROR" });
		expect(screen.getByText("Collaboration")).toBeTruthy();
	});

	it("stays open when a sign out resets the config", () => {
		mount();
		setConfig({ status: "READY", config: {} });
		setConfig({ status: "IDLE", config: null });
		expect(screen.getByText("Collaboration")).toBeTruthy();
	});

	it("writes only the tokens and background the theme sets", () => {
		mocks.config = {
			status: "READY",
			config: {},
			theme: theme({
				tokens: { light: { primary: "#c2410c" }, dark: {} },
				background: { image: "/bg.png" },
			}),
		};
		expect(mount().css()).toBe(
			":root:not(.dark){--primary:#c2410c;}" +
				':root:not(.dark) body::before{background-image:url("/bg.png");}' +
				':root.dark body::before{background-image:url("/bg.png");}',
		);
	});

	it("takes its stylesheet away when unmounted", () => {
		mocks.config = {
			status: "READY",
			config: {},
			theme: theme({
				tokens: { light: { primary: "#c2410c" }, dark: {} },
			}),
		};
		const { css, unmount } = mount();
		expect(css()).not.toBeNull();
		unmount();
		expect(css()).toBeNull();
	});

	it("shows the editor's preview in place of the server's theme", () => {
		mocks.config = { status: "READY", config: {}, theme: null };
		mount();
		act(() =>
			preview(
				parsePlatformAppTheme("collaboration", {
					brand: { name: "Draft" },
				}),
			),
		);
		expect(screen.getByText("Draft")).toBeTruthy();
		act(() => preview(null));
		expect(screen.getByText("Collaboration")).toBeTruthy();
	});

	it("leaves a light user alone when dark mode is off", () => {
		mocks.config = {
			status: "READY",
			config: {},
			theme: theme({ featureFlags: { enableDarkMode: false } }),
		};
		mount();
		expect(mocks.setTheme).not.toHaveBeenCalled();
	});
});
