import { describe, expect, it } from "vitest";
import type { DependencyGraphNode } from "@/api/dependency-map";
import { buildGraphIndex } from "./dependency-graph";
import {
	countSyncChoices,
	filterSyncChoices,
	getSyncChoices,
} from "./dependency-sync-choices";

const node = (
	id: string,
	kind: DependencyGraphNode["kind"],
	type: string,
	overrides: Partial<DependencyGraphNode> = {},
): DependencyGraphNode => ({
	id,
	kind,
	type,
	subtype: null,
	name: id,
	description: null,
	discoverable: false,
	global: false,
	createdBy: null,
	createdByType: null,
	dateCreated: null,
	missing: false,
	x: 0,
	y: 0,
	...overrides,
});

const index = buildGraphIndex({
	nodes: [
		node("gpt", "ENGINE", "MODEL", { name: "Writer" }),
		node("claude", "ENGINE", "MODEL", { name: "Assistant" }),
		node("sales", "ENGINE", "DATABASE", { name: "Sales" }),
		node("helper", "PROJECT", "WORKSPACE", { name: "Helper" }),
		node("nightly", "PROJECT", "AUTOMATION", { name: "Nightly" }),
		node("board", "PROJECT", "BLOCKS", { name: "Board" }),
		node("portal", "PROJECT", "CODE", { name: "Portal" }),
		node("tone", "PROJECT", "SKILL", { name: "Tone" }),
		node("notes", "PROJECT", "NOTEBOOK", { name: "Notes" }),
		node("gone", "ENGINE", "MODEL", { name: "Gone", missing: true }),
		node("unnamed", "ENGINE", "STORAGE", { name: "" }),
	],
	edges: [],
	nodeSize: { width: 240, height: 64 },
});

describe("getSyncChoices", () => {
	it("offers every engine and the agents, automations, blocks apps and code apps, in legend order then by name", () => {
		expect(getSyncChoices(index).map((choice) => choice.id)).toEqual([
			"portal",
			"helper",
			"sales",
			"claude",
			"gpt",
			"unnamed",
			"board",
			"nightly",
		]);
	});

	it("names an item with no name by its id", () => {
		expect(
			getSyncChoices(index).find((choice) => choice.id === "unnamed"),
		).toMatchObject({
			name: "unnamed",
			type: "STORAGE",
			family: "STORAGE",
		});
	});
});

describe("filterSyncChoices", () => {
	const choices = getSyncChoices(index);

	it("keeps every item for a blank search and no type", () => {
		expect(filterSyncChoices(choices, "  ", null)).toEqual(choices);
	});

	it("finds an item by its name or its id, ignoring case", () => {
		expect(
			filterSyncChoices(choices, "WRI", null).map((choice) => choice.id),
		).toEqual(["gpt"]);
		expect(
			filterSyncChoices(choices, "gp", null).map((choice) => choice.id),
		).toEqual(["gpt"]);
	});

	it("keeps one type", () => {
		expect(
			filterSyncChoices(choices, "", "MODEL").map((choice) => choice.id),
		).toEqual(["claude", "gpt"]);
	});

	it("applies the search within the type", () => {
		expect(filterSyncChoices(choices, "sales", "MODEL")).toEqual([]);
	});
});

describe("countSyncChoices", () => {
	it("counts the items of each type", () => {
		expect(countSyncChoices(getSyncChoices(index))).toEqual(
			new Map([
				["CODE", 1],
				["WORKSPACE", 1],
				["DATABASE", 1],
				["MODEL", 2],
				["STORAGE", 1],
				["BLOCKS", 1],
				["AUTOMATION", 1],
			]),
		);
	});
});
