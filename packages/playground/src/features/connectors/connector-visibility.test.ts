import { describe, expect, test } from "vitest";
import { getHiddenProviders } from "./connector-visibility";

describe("getHiddenProviders", () => {
	test("offers every account when the theme lists no groups", () => {
		expect(getHiddenProviders(undefined, [])).toEqual([]);
		expect(getHiddenProviders({}, null)).toEqual([]);
		expect(getHiddenProviders({ MICROSOFT: [] }, [])).toEqual([]);
		expect(getHiddenProviders({ MICROSOFT: ["  "] }, [])).toEqual([]);
	});

	test("offers an account to a user in any of its groups, ignoring case and spaces", () => {
		const providerGroups = { MICROSOFT: ["M365-Pilot", "Exec Team"] };
		expect(
			getHiddenProviders(providerGroups, ["staff", " exec team "]),
		).toEqual([]);
		expect(getHiddenProviders(providerGroups, ["m365-pilot"])).toEqual([]);
	});

	test("hides an account from a user in none of its groups, or with no groups", () => {
		const providerGroups = { MICROSOFT: ["M365-Pilot"] };
		expect(getHiddenProviders(providerGroups, ["staff"])).toEqual([
			"MICROSOFT",
		]);
		expect(getHiddenProviders(providerGroups, [])).toEqual(["MICROSOFT"]);
	});

	test("hides a restricted account while the user's groups are not known", () => {
		expect(getHiddenProviders({ MICROSOFT: ["M365-Pilot"] }, null)).toEqual(
			["MICROSOFT"],
		);
	});

	test("judges each account on its own groups", () => {
		expect(
			getHiddenProviders(
				{ MICROSOFT: ["M365-Pilot"], GOOGLE: ["Workspace"] },
				["workspace"],
			),
		).toEqual(["MICROSOFT"]);
	});
});
