import { renderHook } from "@testing-library/react";
import type { ReactNode } from "react";
import { describe, expect, it, vi } from "vitest";
import { PlatformThemePreviewStore } from "./platform-theme-preview.store";
import { parsePlatformThemeSection } from "./platform-theme-schema";
import { PlatformThemeProvider } from "./platform-theme-section.context";
import { usePlatformTheme } from "./use-platform-theme";

const mocks = vi.hoisted(() => ({ resolvedTheme: "light" }));

vi.mock("@semoss/ui/theme-provider", () => ({
	useTheme: () => ({ resolvedTheme: mocks.resolvedTheme }),
}));

/** Read the hook for a playground section in the given page mode. */
const read = (section: Record<string, unknown>, mode: "light" | "dark") => {
	mocks.resolvedTheme = mode;
	const parsed = parsePlatformThemeSection("playground", section);
	const wrapper = ({ children }: { children: ReactNode }) => (
		<PlatformThemeProvider
			app="playground"
			section={parsed}
			preview={new PlatformThemePreviewStore()}
		>
			{children}
		</PlatformThemeProvider>
	);
	const { result } = renderHook(() => usePlatformTheme<"playground">(), {
		wrapper,
	});
	return { view: result.current, parsed };
};

const both = {
	brand: { logo: "/light.svg", logoDark: "/dark.svg" },
	background: {
		image: "/bg.png",
		imageDark: "/bg-dark.png",
		illustrations: {
			landing: "/landing.png",
			landingDark: "/landing-dark.png",
		},
	},
	tokens: { light: { primary: "#111111" }, dark: { primary: "#eeeeee" } },
};

describe("usePlatformTheme", () => {
	it("picks the dark values on a dark page", () => {
		const { view } = read(both, "dark");
		expect(view.mode).toBe("dark");
		expect(view.brand.logo).toBe("/dark.svg");
		expect(view.background.image).toBe("/bg-dark.png");
		expect(view.background.illustrations.landing).toBe("/landing-dark.png");
		expect(view.tokens).toEqual({ primary: "#eeeeee" });
		expect(view.brand).not.toHaveProperty("logoDark");
		expect(view.background).not.toHaveProperty("imageDark");
		expect(view.background.illustrations).not.toHaveProperty("landingDark");
	});

	it("falls back to the light values when the dark ones are unset", () => {
		const { view } = read(
			{ brand: { logo: "/light.svg" }, background: { image: "/bg.png" } },
			"dark",
		);
		expect(view.brand.logo).toBe("/light.svg");
		expect(view.background.image).toBe("/bg.png");
	});

	it("stays light when the theme turns dark mode off", () => {
		const { view } = read(
			{ ...both, featureFlags: { enableDarkMode: false } },
			"dark",
		);
		expect(view.mode).toBe("light");
		expect(view.brand.logo).toBe("/light.svg");
		expect(view.tokens).toEqual({ primary: "#111111" });
	});

	it("keeps the section's own fields and the raw section", () => {
		const { view, parsed } = read(both, "light");
		expect(view.brand.name).toBe(parsed.brand.name);
		expect(view.chat).toBe(parsed.chat);
		expect(view.raw).toBe(parsed);
		expect(view.raw.brand.logoDark).toBe("/dark.svg");
	});

	it("throws outside <PlatformTheme>", () => {
		vi.spyOn(console, "error").mockImplementation(() => undefined);
		expect(() => renderHook(() => usePlatformTheme())).toThrow(
			/within <PlatformTheme>/,
		);
	});
});
