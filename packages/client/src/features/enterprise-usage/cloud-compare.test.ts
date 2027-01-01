import { describe, expect, it } from "vitest";
import { compareCloud, knownTotal, latestEstimateDay } from "./cloud-compare";
import type { CloudSeries } from "./cost-summary";

function cloud(
	over: Omit<Partial<CloudSeries>, "services"> & {
		services?: [string, number, number?][];
	} = {},
): CloudSeries {
	const { services = [], ...rest } = over;
	return {
		id: "aws",
		label: "AWS",
		basis: "",
		days: [{ day: "2026-12-01", knownUsd: 10, unpricedLines: 0 }],
		services: services.map(([service, knownUsd, unpricedLines = 0]) => ({
			service,
			knownUsd,
			unpricedLines,
		})),
		daysWithEstimates: 1,
		notes: [],
		...rest,
	};
}

describe("knownTotal and latestEstimateDay", () => {
	it("is unavailable, not zero, when no day is known", () => {
		expect(
			knownTotal(
				cloud({
					days: [
						{ day: "2026-12-01", knownUsd: null, unpricedLines: 2 },
					],
				}),
			),
		).toBeNull();
	});

	it("sums only the known days and finds the latest day with any line", () => {
		const series = cloud({
			days: [
				{ day: "2026-12-01", knownUsd: 1.5, unpricedLines: 0 },
				{ day: "2026-12-02", knownUsd: null, unpricedLines: 0 },
				{ day: "2026-12-03", knownUsd: null, unpricedLines: 4 },
				{ day: "2026-12-04", knownUsd: 2, unpricedLines: 0 },
			],
		});
		expect(knownTotal(series)).toBe(3.5);
		expect(latestEstimateDay(series)).toBe("2026-12-04");
		expect(latestEstimateDay(cloud({ days: [] }))).toBeNull();
	});
});

describe("compareCloud", () => {
	it("says nothing for a cloud with no estimate, and explains an empty earlier period", () => {
		expect(
			compareCloud(cloud({ daysWithEstimates: 0 }), 7, cloud(), 7),
		).toEqual({
			kind: "none",
		});
		const result = compareCloud(cloud(), 7, undefined, 7);
		expect(result.kind).toBe("withheld");
		expect(
			compareCloud(cloud(), 7, cloud({ daysWithEstimates: 0 }), 7).kind,
		).toBe("withheld");
	});

	it("withholds the change when the periods have different amounts of data", () => {
		const result = compareCloud(
			cloud({ daysWithEstimates: 7 }),
			7,
			cloud({ daysWithEstimates: 3 }),
			7,
		);
		expect(result.kind).toBe("withheld");
		if (result.kind === "withheld") {
			expect(result.reason).toContain(
				"7 of 7 days now and 3 of 7 before",
			);
		}
	});

	it("compares whole periods of different lengths and says they differ", () => {
		const result = compareCloud(
			cloud({ daysWithEstimates: 30 }),
			30,
			cloud({ daysWithEstimates: 31 }),
			31,
		);
		expect(result.kind).toBe("compared");
		if (result.kind === "compared") {
			expect(result.caveats.join(" ")).toContain("differ in length");
		}
	});

	it("compares alike partial periods but says both are partial", () => {
		const result = compareCloud(
			cloud({ daysWithEstimates: 5 }),
			7,
			cloud({ daysWithEstimates: 5 }),
			7,
		);
		expect(result.kind === "compared" && result.caveats[0]).toContain(
			"5 of 7 days",
		);
	});

	it("lists the biggest movers first, skips the unchanged, and treats an absent service as none", () => {
		const result = compareCloud(
			cloud({
				services: [
					["ec2", 20],
					["s3", 5],
					["new", 1],
				],
			}),
			1,
			cloud({
				services: [
					["ec2", 10],
					["s3", 5],
					["gone", 4],
				],
			}),
			1,
		);
		if (result.kind !== "compared")
			throw new Error("expected a comparison");
		expect(result.movers.map((m) => m.service)).toEqual([
			"ec2",
			"gone",
			"new",
		]);
		const gone = result.movers.find((m) => m.service === "gone");
		expect(gone?.currentUsd).toBe(0);
		expect(gone?.change).toMatchObject({ kind: "down", percent: 100 });
		// nothing before: never a percentage of nothing
		expect(
			result.movers.find((m) => m.service === "new")?.change.kind,
		).toBe("new");
	});

	it("shows only the five biggest movers", () => {
		const many = Array.from({ length: 9 }, (_, i): [string, number] => [
			`s${i}`,
			i + 1,
		]);
		const result = compareCloud(
			cloud({ services: many }),
			1,
			cloud({ services: [] }),
			1,
		);
		expect(result.kind === "compared" && result.movers).toHaveLength(5);
	});

	it("warns when lines with no price sit in either period", () => {
		const result = compareCloud(
			cloud({ services: [["ec2", 1, 2]] }),
			1,
			cloud({ services: [["ec2", 1]] }),
			1,
		);
		expect(
			result.kind === "compared" && result.caveats.join(" "),
		).toContain("no price");
	});

	it("marks an amount that is unavailable in either period as not comparable", () => {
		const unknown = cloud({
			days: [{ day: "2026-12-01", knownUsd: null, unpricedLines: 1 }],
		});
		const result = compareCloud(unknown, 1, cloud(), 1);
		expect(result.kind === "compared" && result.change.kind).toBe(
			"unavailable",
		);
	});
});
