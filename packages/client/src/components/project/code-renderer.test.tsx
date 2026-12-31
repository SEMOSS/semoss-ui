import { describe, expect, it, vi } from "vitest";
import { getAppPagesUrl } from "./code-renderer";

vi.mock("@semoss/sdk/react", () => ({ Env: { MODULE: "/Monolith" } }));
vi.mock("@semoss/ui/theme-provider", () => ({ useTheme: vi.fn() }));

describe("getAppPagesUrl", () => {
	it("points at the published pages without a branch", () => {
		expect(getAppPagesUrl("a1")).toBe("/Monolith/public_home/a1/portals/");
	});

	it("points at a branch's own pages, keeping its folders readable", () => {
		expect(getAppPagesUrl("a1", "feature/new look#2")).toBe(
			"/Monolith/public_home/a1/branches/feature/new%20look%232/portals/",
		);
	});
});
