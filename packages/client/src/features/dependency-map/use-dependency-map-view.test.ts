import { describe, expect, it } from "vitest";
import {
	readDependencyMapView,
	startExploration,
	writeDependencyMapView,
} from "./use-dependency-map-view";

describe("readDependencyMapView", () => {
	it("starts with no lens, exploration, filter or selection", () => {
		expect(readDependencyMapView(new URLSearchParams())).toMatchObject({
			query: "",
			selectedId: "",
			lens: "none",
			exploreRootId: "",
			steps: [],
			families: null,
			links: "ALL",
			showSubsetOnly: false,
		});
	});

	it("ignores values it does not know", () => {
		const view = readDependencyMapView(
			new URLSearchParams(
				"lens=x&types=MODEL,NOPE&step=sideways&step=up:&step=show:",
			),
		);
		expect(view.lens).toBe("none");
		expect(view.steps).toEqual([]);
		expect([...(view.families ?? [])]).toEqual(["MODEL"]);
	});

	it("reads an exploration's steps in order, an id keeping its colons", () => {
		const view = readDependencyMapView(
			new URLSearchParams(
				"lens=explore&focus=agent&step=down:agent&step=both&step=show:ns:model",
			),
		);
		expect(view.lens).toBe("explore");
		expect(view.exploreRootId).toBe("agent");
		expect(view.selectedId).toBe("");
		expect(view.steps).toEqual([
			{ kind: "item", id: "agent", direction: "DEPENDENTS" },
			{ kind: "all", direction: "BOTH" },
			{ kind: "show", id: "ns:model" },
		]);
	});

	it("reads a group and an ungroup step: the way, the type, then the id with its colons", () => {
		const view = readDependencyMapView(
			new URLSearchParams(
				"lens=explore&focus=model&step=group:down:CODE:ns:model&step=ungroup:up:DATABASE:app",
			),
		);
		expect(view.steps).toEqual([
			{
				kind: "group",
				id: "ns:model",
				way: "DEPENDENTS",
				family: "CODE",
			},
			{
				kind: "ungroup",
				id: "app",
				way: "DEPENDENCIES",
				family: "DATABASE",
			},
		]);
	});

	it("ignores a group step with no item, an unknown type, or a way that is not one", () => {
		const view = readDependencyMapView(
			new URLSearchParams(
				"step=group:down:CODE:&step=group:down:NOPE:a&step=group:both:CODE:a&step=group:down&step=ungroup",
			),
		);
		expect(view.steps).toEqual([]);
	});
});

describe("a link to a Trace", () => {
	it("opens as an exploration that traversed once from the item, in the Trace's direction", () => {
		const view = readDependencyMapView(
			new URLSearchParams(
				"focus=agent&lens=trace&dir=DEPENDENCIES&depth=2",
			),
		);
		expect(view).toMatchObject({
			lens: "explore",
			exploreRootId: "agent",
			selectedId: "agent",
			steps: [{ kind: "item", id: "agent", direction: "DEPENDENCIES" }],
		});
	});

	it("traverses both ways from an item given alone", () => {
		const view = readDependencyMapView(new URLSearchParams("focus=agent"));
		expect(view.lens).toBe("explore");
		expect(view.steps).toEqual([
			{ kind: "item", id: "agent", direction: "BOTH" },
		]);
	});

	it("is written as the exploration it opens as on the first change", () => {
		const params = new URLSearchParams(
			"focus=agent&lens=trace&dir=DEPENDENTS&depth=1&scope=traced",
		);
		writeDependencyMapView(params, { query: "claims" });
		expect(params.get("lens")).toBe("explore");
		expect(params.getAll("step")).toEqual(["down:agent"]);
		expect(params.get("selected")).toBe("agent");
		expect(params.has("dir")).toBe(false);
		expect(params.has("depth")).toBe(false);
		expect(params.has("scope")).toBe(false);
		expect(readDependencyMapView(params)).toMatchObject({
			query: "claims",
			lens: "explore",
			exploreRootId: "agent",
			selectedId: "agent",
			steps: [{ kind: "item", id: "agent", direction: "DEPENDENTS" }],
		});
	});

	it("keeps the drawer closed once it is closed", () => {
		const params = new URLSearchParams("focus=agent");
		writeDependencyMapView(params, { selectedId: "" });
		expect(readDependencyMapView(params).selectedId).toBe("");
	});
});

describe("the picked user", () => {
	it("keeps the login type beside the id", () => {
		const params = new URLSearchParams();
		writeDependencyMapView(params, {
			lens: "access",
			userId: "jdoe",
			userType: "NATIVE",
		});
		expect(readDependencyMapView(params)).toMatchObject({
			lens: "access",
			userId: "jdoe",
			userType: "NATIVE",
		});
		writeDependencyMapView(params, { userId: "", userType: "" });
		expect(params.has("user")).toBe(false);
		expect(params.has("userType")).toBe(false);
	});
});

describe("the subset toggle", () => {
	it("reads and writes as subset=1, left out when off", () => {
		const params = new URLSearchParams();
		writeDependencyMapView(params, { showSubsetOnly: true });
		expect(params.get("subset")).toBe("1");
		expect(readDependencyMapView(params).showSubsetOnly).toBe(true);
		writeDependencyMapView(params, { showSubsetOnly: false });
		expect(params.has("subset")).toBe(false);
		expect(readDependencyMapView(params).showSubsetOnly).toBe(false);
	});

	it("is not read from a Trace link's scope, which the first change drops", () => {
		const params = new URLSearchParams(
			"focus=agent&lens=trace&scope=traced",
		);
		expect(readDependencyMapView(params).showSubsetOnly).toBe(false);
		writeDependencyMapView(params, { showSubsetOnly: true });
		expect(params.has("scope")).toBe(false);
		expect(params.get("subset")).toBe("1");
	});

	it("stays on across views and explorations", () => {
		const params = new URLSearchParams("subset=1");
		writeDependencyMapView(params, { lens: "access" });
		writeDependencyMapView(params, startExploration("agent", "BOTH"));
		writeDependencyMapView(params, {
			query: "",
			families: null,
			links: "ALL",
		});
		expect(readDependencyMapView(params).showSubsetOnly).toBe(true);
	});
});

describe("writeDependencyMapView", () => {
	it("writes a change and reads it back, leaving defaults out", () => {
		const params = new URLSearchParams("q=old&links=MANUAL");
		writeDependencyMapView(params, {
			query: "claims",
			lens: "explore",
			exploreRootId: "a",
			steps: [
				{ kind: "item", id: "a", direction: "DEPENDENCIES" },
				{ kind: "all", direction: "DEPENDENTS" },
			],
			families: new Set(["MODEL", "WORKSPACE"]),
			links: "ALL",
		});
		expect(params.get("links")).toBeNull();
		expect(params.get("types")).toBe("WORKSPACE,MODEL");
		expect(params.getAll("step")).toEqual(["up:a", "down"]);
		expect(readDependencyMapView(params)).toMatchObject({
			query: "claims",
			lens: "explore",
			exploreRootId: "a",
			steps: [
				{ kind: "item", id: "a", direction: "DEPENDENCIES" },
				{ kind: "all", direction: "DEPENDENTS" },
			],
		});
		writeDependencyMapView(params, {
			query: "",
			steps: [],
			families: null,
		});
		expect(params.has("q")).toBe(false);
		expect(params.has("step")).toBe(false);
		expect(params.has("types")).toBe(false);
		expect(params.get("focus")).toBe("a");
	});

	it("writes a group and an ungroup step and reads them back", () => {
		const steps = [
			{ kind: "item", id: "a", direction: "DEPENDENTS" },
			{ kind: "group", id: "a", way: "DEPENDENTS", family: "CODE" },
			{ kind: "ungroup", id: "a", way: "DEPENDENTS", family: "CODE" },
			{
				kind: "group",
				id: "ns:b",
				way: "DEPENDENCIES",
				family: "VECTOR",
			},
		] as const;
		const params = new URLSearchParams();
		writeDependencyMapView(params, { lens: "explore", steps });
		expect(params.getAll("step")).toEqual([
			"down:a",
			"group:down:CODE:a",
			"ungroup:down:CODE:a",
			"group:up:VECTOR:ns:b",
		]);
		expect(readDependencyMapView(params).steps).toEqual(steps);
	});

	it("keeps the exploration while another lens shows", () => {
		const params = new URLSearchParams();
		writeDependencyMapView(params, startExploration("agent", "BOTH"));
		writeDependencyMapView(params, { lens: "none" });
		expect(readDependencyMapView(params)).toMatchObject({
			lens: "none",
			exploreRootId: "agent",
			steps: [{ kind: "item", id: "agent", direction: "BOTH" }],
		});
	});
});

describe("startExploration", () => {
	it("starts from the item alone, open in the drawer", () => {
		expect(startExploration("agent")).toEqual({
			lens: "explore",
			exploreRootId: "agent",
			steps: [],
			selectedId: "agent",
			selectedEdgeId: "",
		});
	});

	it("traverses once from the item when given a direction", () => {
		expect(startExploration("agent", "DEPENDENTS").steps).toEqual([
			{ kind: "item", id: "agent", direction: "DEPENDENTS" },
		]);
	});
});
