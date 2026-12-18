import { renderHook } from "@testing-library/react";
import { beforeEach, describe, expect, test, vi } from "vitest";
import { useConnections } from "./use-connections";

const mocks = vi.hoisted(() => ({
	groups: null as string[] | null,
	providerGroups: {} as Record<string, string[]>,
}));

// the session's logins, the signed in user and the theme come from the
// server; the tests stand in for them
vi.mock("@semoss/sdk/react", () => ({
	useLogins: () => ({
		logins: { SAML: "Ada" },
		primaryLogin: "SAML",
		connectorAccess: null,
		availableProviders: [
			{ provider: "ms", isOauth: true },
			{ provider: "google", isOauth: true },
		],
		status: "READY",
		refresh: vi.fn(async () => undefined),
		disconnect: vi.fn(async () => undefined),
	}),
	useSession: (selector: (state: { user: unknown }) => unknown): unknown =>
		selector({
			user:
				mocks.groups === null
					? null
					: { groupInfo: { groups: mocks.groups } },
		}),
}));
vi.mock("@semoss/shared", async (importOriginal) => ({
	...(await importOriginal<typeof import("@semoss/shared")>()),
	usePlatformTheme: () => ({
		connectors: { providerGroups: mocks.providerGroups },
	}),
}));

const providerIds = () =>
	renderHook(() => useConnections()).result.current.connections.map(
		(connection) => connection.provider.id,
	);

beforeEach(() => {
	mocks.groups = ["Staff"];
	mocks.providerGroups = {};
});

describe("useConnections", () => {
	test("lists every account when the theme restricts none", () => {
		expect(providerIds()).toEqual(["MICROSOFT", "GOOGLE"]);
	});

	test("leaves out an account the user is in none of the groups for", () => {
		mocks.providerGroups = { MICROSOFT: ["M365-Pilot"] };
		expect(providerIds()).toEqual(["GOOGLE"]);
	});

	test("lists an account for a user in one of its groups", () => {
		mocks.providerGroups = { MICROSOFT: ["M365-Pilot"] };
		mocks.groups = ["Staff", "m365-pilot"];
		expect(providerIds()).toEqual(["MICROSOFT", "GOOGLE"]);
	});

	test("leaves out a restricted account until the user is known", () => {
		mocks.providerGroups = { MICROSOFT: ["M365-Pilot"] };
		mocks.groups = null;
		expect(providerIds()).toEqual(["GOOGLE"]);
	});
});
