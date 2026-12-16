import { renderHook } from "@testing-library/react";
import { afterEach, expect, it } from "vitest";
import { Session } from "@semoss/sdk";
import { useIsCurrentLogin } from "./use-is-current-login";

afterEach(() => {
	Session.logins.reset();
});

it("knows the signed in user by login type and id", () => {
	Session.logins.seed({
		logins: { native: "Ada", microsoft: "Ada Lovelace" },
		loginDetails: { native: { id: "ada" }, microsoft: { id: "ms-ada" } },
	});
	const { result } = renderHook(() => useIsCurrentLogin());
	const isCurrentLogin = result.current;

	expect(isCurrentLogin("NATIVE", "ada")).toBe(true);
	expect(isCurrentLogin("microsoft", "ms-ada")).toBe(true);
	// the same id under another login type is someone else
	expect(isCurrentLogin("MICROSOFT", "ada")).toBe(false);
	// nobody without a login type
	expect(isCurrentLogin(null, "ms-ada")).toBe(false);
	expect(isCurrentLogin("", "ada")).toBe(false);
	expect(isCurrentLogin(undefined, "bob")).toBe(false);
	// nobody without an id
	expect(isCurrentLogin("NATIVE", "")).toBe(false);
	expect(isCurrentLogin(null, null)).toBe(false);
});
