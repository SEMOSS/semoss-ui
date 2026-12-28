import { describe, expect, it } from "vitest";
import migrated from "./platform-theme-migrated.fixture.json";
import { isPlatformTheme, parsePlatformTheme } from "./platform-theme-schema";

// The fixture is a copy of the server's `test/resources/prerna/theme/theme-v3-expected.json`: what
// `ThemeMigrator` writes for a full v1 theme. Refresh it when the migration's output changes.
describe("a theme the server migrated from v1", () => {
	it("is current and parses without losing any value the migration wrote", () => {
		expect(isPlatformTheme(migrated)).toBe(true);
		expect(parsePlatformTheme(migrated)).toMatchObject(migrated);
	});
});
