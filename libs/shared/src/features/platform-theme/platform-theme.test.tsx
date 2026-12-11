import { cleanup, render } from "@testing-library/react";
import { afterEach, describe, expect, it, vi } from "vitest";
import { PlatformTheme } from "./platform-theme";
import type { CollaborationTheme } from "./platform-theme.types";
import { parsePlatformThemeSection } from "./platform-theme-schema";

const mocks = vi.hoisted(() => ({
	section: null as unknown as CollaborationTheme,
	setTheme: vi.fn(),
}));

vi.mock("./use-platform-theme", () => ({
	usePlatformTheme: () => mocks.section,
}));
vi.mock("./platform-theme-live", () => ({
	watchPlatformThemeChanges: () => () => undefined,
}));
vi.mock("@semoss/ui/theme-provider", () => ({
	useTheme: () => ({ resolvedTheme: "light", setTheme: mocks.setTheme }),
}));

/** Render the component for a collaboration section and return its CSS, if any. */
const renderCss = (section: Record<string, unknown>) => {
	mocks.section = parsePlatformThemeSection("collaboration", section);
	const { container } = render(<PlatformTheme app="collaboration" />);
	return container.querySelector("style")?.textContent ?? null;
};

describe("PlatformTheme", () => {
	afterEach(cleanup);

	it("writes no CSS when the theme sets nothing, leaving what is loaded", () => {
		expect(renderCss({})).toBeNull();
	});

	it("writes only the tokens and background the theme sets", () => {
		const css = renderCss({
			tokens: { light: { primary: "#c2410c" }, dark: {} },
			background: { image: "/bg.png" },
		});
		expect(css).toBe(
			":root:not(.dark){--primary:#c2410c;}" +
				':root:not(.dark) body::before{background-image:url("/bg.png");}' +
				':root.dark body::before{background-image:url("/bg.png");}',
		);
	});

	it("sets the tab title and holds users on light when dark mode is off", () => {
		renderCss({
			brand: { name: "Acme" },
			featureFlags: { enableDarkMode: false },
		});
		expect(document.title).toBe("Acme");
		expect(mocks.setTheme).not.toHaveBeenCalled();
	});
});
