import { beforeEach, expect, test, vi } from "vitest";
import { post } from "@semoss/sdk/react";
import { deactivateAdminThemes } from "./theme";

vi.mock("@semoss/sdk/react", () => ({
	Env: { MODULE: "/Monolith" },
	get: vi.fn(),
	post: vi.fn(),
}));

/** A response carrying `data`. */
const respond = (data: unknown) => ({ response: {} as Response, data });

beforeEach(() => {
	vi.mocked(post).mockReset();
});

test("turning the active theme off sends no theme, so none is saved again", async () => {
	vi.mocked(post).mockResolvedValue(respond(true));

	await deactivateAdminThemes();

	expect(post).toHaveBeenCalledExactlyOnceWith(
		"/Monolith/api/themes/setAllAdminThemesInactive",
		{},
	);
});

test("a refusal to turn the active theme off is an error", async () => {
	vi.mocked(post).mockResolvedValue(respond(false));

	await expect(deactivateAdminThemes()).rejects.toThrow(
		"The server did not turn the theme off",
	);
});
