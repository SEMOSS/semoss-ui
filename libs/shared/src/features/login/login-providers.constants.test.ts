import { describe, expect, it } from "vitest";
import { isButtonLoginProvider } from "./login-providers.constants";

describe("isButtonLoginProvider", () => {
	it.each([
		{ provider: "ms", isOauth: true, expected: true },
		{ provider: "saml", isOauth: false, expected: true },
		{ provider: "native", isOauth: false, expected: false },
		{ provider: "cac", isOauth: false, expected: false },
	])("is $expected for $provider", ({ provider, isOauth, expected }) => {
		expect(isButtonLoginProvider({ provider, isOauth })).toBe(expected);
	});
});
