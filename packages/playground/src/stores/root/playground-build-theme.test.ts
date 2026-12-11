import { expect, test } from "vitest";
import { parsePlatformThemeSection } from "@semoss/shared";
import { readPlaygroundBuildTheme } from "./playground-build-theme";

test("a wrapped or flat build theme reads the same", () => {
	const section = { featureFlags: { enableAgent: false } };
	expect(
		readPlaygroundBuildTheme("", JSON.stringify({ playground: section })),
	).toEqual(section);
	expect(readPlaygroundBuildTheme("", JSON.stringify(section))).toEqual(
		section,
	);
});

test("the build's name fills in only a missing brand name", () => {
	expect(readPlaygroundBuildTheme("Team", "{}")).toEqual({
		brand: { name: "Team" },
	});
	expect(
		readPlaygroundBuildTheme(
			"Team",
			JSON.stringify({ brand: { name: "Theme", logo: "/logo.png" } }),
		),
	).toEqual({ brand: { name: "Theme", logo: "/logo.png" } });
});

test("a malformed build theme gives the defaults", () => {
	const section = readPlaygroundBuildTheme("", "{not json");
	expect(section).toEqual({});
	expect(parsePlatformThemeSection("playground", section).brand.name).toBe(
		"Playground",
	);
});

test("the build theme parses in the current shape", () => {
	const section = parsePlatformThemeSection(
		"playground",
		readPlaygroundBuildTheme(
			"Team",
			JSON.stringify({
				playground: {
					featureFlags: { enableModelSelect: false },
					navigation: { chatHistoryDate: true },
				},
			}),
		),
	);
	expect(section.brand.name).toBe("Team");
	expect(section.featureFlags.enableModelSelect).toBe(false);
	expect(section.navigation.chatHistoryDate).toBe(true);
	expect(section.navigation.expandedByDefault).toBe(true);
});
