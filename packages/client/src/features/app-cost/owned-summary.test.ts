import { afterEach, describe, expect, it, vi } from "vitest";
import { figures, ownedBody } from "./fixtures.test-helper";
import { loadOwnedSummary, parseOwnedSummary } from "./owned-summary";

afterEach(() => vi.restoreAllMocks());

const WINDOW = { start: "2026-12-01", end: "2026-12-03" };

function reply(status: number, body?: unknown) {
	return vi.spyOn(globalThis, "fetch").mockResolvedValue(
		new Response(body === undefined ? null : JSON.stringify(body), {
			status,
		}),
	);
}

describe("parseOwnedSummary", () => {
	it("reads amounts as numbers and keeps null as unavailable, never zero", () => {
		const summary = parseOwnedSummary(ownedBody());
		const [application] = summary.applications;
		expect(summary.synced).toBe(true);
		expect(application?.applicationId).toBe("app-one");
		expect(application?.totals.recordedUsd).toBe(0.005);
		expect(application?.totals.estimatedUsd).toBeNull();
		expect(application?.days[1]).toMatchObject({
			recordedUsd: null,
			hasUsage: false,
		});
		expect(application?.resources[0]).toMatchObject({
			resourceId: "model-1",
			label: "Fast model",
			kind: "model",
		});
	});

	it("accepts a resource with no id", () => {
		const body = ownedBody({
			application: {
				resources: [
					{
						resource_id: null,
						label: "[unassigned]",
						kind: "database",
						...figures(),
					},
				],
			},
		});
		expect(
			parseOwnedSummary(body).applications[0]?.resources[0]?.resourceId,
		).toBeNull();
	});

	it.each([
		["a body that is not an object", "nope"],
		["a missing sync flag", { ...ownedBody(), synced: "yes" }],
		[
			"an amount that is a number",
			ownedBody({
				application: { totals: figures({ recorded_usd: 0.5 }) },
			}),
		],
		[
			"an amount that is not numeric",
			ownedBody({
				application: { totals: figures({ recorded_usd: "lots" }) },
			}),
		],
		[
			"a negative count",
			ownedBody({ application: { totals: figures({ events: -1 }) } }),
		],
		[
			"a day with no usage flag",
			ownedBody({
				application: { days: [{ day: "2026-12-01", ...figures() }] },
			}),
		],
		[
			"an applications list that is not a list",
			{ ...ownedBody(), applications: {} },
		],
	])("refuses %s", (_name, body) => {
		expect(() => parseOwnedSummary(body)).toThrow(/cost plugin/);
	});
});

describe("loadOwnedSummary", () => {
	it("reads the owner route on this origin with the browser's own login", async () => {
		const spy = reply(200, ownedBody());
		const summary = await loadOwnedSummary("/cost/", WINDOW);
		expect(summary.applications).toHaveLength(1);
		const [url, init] = spy.mock.calls[0] ?? [];
		expect(url).toBe(
			"/cost/platform/owned/summary?start=2026-12-01&end=2026-12-03",
		);
		expect(init).toMatchObject({
			credentials: "same-origin",
			cache: "no-store",
			redirect: "error",
		});
	});

	it("says so when the sign-in did not arrive", async () => {
		reply(401);
		await expect(loadOwnedSummary("/cost/", WINDOW)).rejects.toMatchObject({
			kind: "signed-out",
		});
	});

	it("does not call an owner's read an administrator's", async () => {
		reply(403);
		await expect(loadOwnedSummary("/cost/", WINDOW)).rejects.toMatchObject({
			kind: "unavailable",
			message: "The cost plugin answered HTTP 403.",
		});
	});

	it("reports a proxy that returns something else, and one that cannot be reached", async () => {
		vi.spyOn(globalThis, "fetch").mockResolvedValue(
			new Response("<html>", { status: 200 }),
		);
		await expect(loadOwnedSummary("/cost/", WINDOW)).rejects.toMatchObject({
			kind: "invalid",
		});
		vi.spyOn(globalThis, "fetch").mockRejectedValue(new TypeError("down"));
		await expect(loadOwnedSummary("/cost/", WINDOW)).rejects.toMatchObject({
			kind: "unavailable",
		});
	});
});
