import { describe, expect, it } from "vitest";
import type {
	DependencyGraphEdge,
	DependencyGraphNode,
} from "@/api/dependency-map";
import {
	countExploredFamilies,
	type DependencyExploration,
	describeGroup,
	describeTrailStep,
	type ExplorationStep,
	exploreNetwork,
	getCardLinkId,
	getGroupCardId,
	getStepBounds,
	getStepsToDraw,
	getStepsToGroup,
	getTraversalCounts,
	isSameGroupTarget,
	searchExploration,
} from "./dependency-exploration";
import {
	buildGraphIndex,
	getNetworkBounds,
	type NetworkBounds,
} from "./dependency-graph";

const node = (id: string, type: string, name: string): DependencyGraphNode => ({
	id,
	kind: ["MODEL", "VECTOR", "DATABASE", "GUARDRAIL"].includes(type)
		? "ENGINE"
		: "PROJECT",
	type,
	subtype: null,
	name,
	description: null,
	discoverable: false,
	global: false,
	createdBy: null,
	createdByType: null,
	dateCreated: null,
	missing: false,
	x: 5000,
	y: 5000,
});

const edge = (
	source: string,
	target: string,
	role = "MANUAL",
): DependencyGraphEdge => ({
	id: `${source}|${target}|${role}`,
	source,
	target,
	role,
	isAutomatic: role !== "MANUAL",
	name: null,
	description: null,
	dateAdded: null,
	addedBy: null,
	addedByType: null,
	inCycle: false,
	delegatedPermission: null,
});

const nodeSize = { width: 240, height: 64 };

/**
 * app =(two links)=> agent -> model -> guardrail
 *                    agent -> vector -> model
 * other-agent -> model
 * looped -> looped
 * lonely (no links)
 */
const index = buildGraphIndex({
	nodes: [
		node("app", "CODE", "Claims App"),
		node("agent", "WORKSPACE", "Claims Agent"),
		node("other-agent", "WORKSPACE", "Triage Agent"),
		node("model", "MODEL", "GPT Model"),
		node("vector", "VECTOR", "Policies"),
		node("guardrail", "GUARDRAIL", "PII Guard"),
		node("looped", "DATABASE", "Looped"),
		node("lonely", "DATABASE", "Claims"),
	],
	edges: [
		edge("app", "agent", "AUTOMATION_NODE"),
		edge("app", "agent"),
		edge("agent", "model", "AGENT_MODEL"),
		edge("agent", "vector", "KNOWLEDGE"),
		edge("vector", "model", "EMBEDDER"),
		edge("model", "guardrail", "GUARDRAIL"),
		edge("other-agent", "model", "AGENT_MODEL"),
		edge("looped", "looped"),
	],
	nodeSize,
});

/**
 * Five apps and two agents use hub. app-1 uses db-1 and db-3, and app-2 uses
 * db-2.
 */
const hubIndex = buildGraphIndex({
	nodes: [
		node("hub", "MODEL", "Shared Model"),
		...[1, 2, 3, 4, 5].map((at) => node(`app-${at}`, "CODE", `App ${at}`)),
		node("ag-1", "WORKSPACE", "Agent 1"),
		node("ag-2", "WORKSPACE", "Agent 2"),
		node("db-1", "DATABASE", "Orders"),
		node("db-2", "DATABASE", "Billing"),
		node("db-3", "DATABASE", "Claims"),
	],
	edges: [
		...[1, 2, 3, 4].map((at) => edge(`app-${at}`, "hub", "APP_MODEL")),
		edge("app-5", "hub"),
		edge("ag-1", "hub", "AGENT_MODEL"),
		edge("ag-2", "hub", "AGENT_MODEL"),
		edge("app-1", "db-1", "APP_DATABASE"),
		edge("app-1", "db-3", "APP_DATABASE"),
		edge("app-2", "db-2", "APP_DATABASE"),
	],
	nodeSize,
});

const APPS = { id: "hub", way: "DEPENDENTS", family: "CODE" } as const;
const AGENTS = { id: "hub", way: "DEPENDENTS", family: "WORKSPACE" } as const;
const APPS_CARD = getGroupCardId(APPS);
const FROM_HUB: ExplorationStep = {
	kind: "item",
	id: "hub",
	direction: "DEPENDENTS",
};

const explore = (
	...args: Parameters<typeof exploreNetwork>
): DependencyExploration => {
	const exploration = exploreNetwork(...args);
	if (!exploration) {
		throw new Error("The network has no such item");
	}
	return exploration;
};

const positions = (
	exploration: DependencyExploration,
): Record<string, [number, number]> =>
	Object.fromEntries(
		exploration.graph.nodes.map((shown) => [shown.id, [shown.x, shown.y]]),
	);

const drawnIds = (exploration: DependencyExploration): string[] =>
	exploration.graph.nodes.map((shown) => shown.id);

/** Where the last step's cards are when the exploration is drawn whole. */
const stepBounds = (exploration: DependencyExploration): NetworkBounds | null =>
	getStepBounds(exploration, buildGraphIndex(exploration.graph));

/** Fails when two cards the exploration draws overlap. */
const expectNoOverlap = (exploration: DependencyExploration): void => {
	const cards = exploration.graph.nodes;
	for (let first = 0; first < cards.length; first++) {
		for (let second = first + 1; second < cards.length; second++) {
			const a = cards[first];
			const b = cards[second];
			const isApart =
				Math.abs(a.x - b.x) >= nodeSize.width ||
				Math.abs(a.y - b.y) >= nodeSize.height;
			expect(isApart, `${a.id} and ${b.id} overlap`).toBe(true);
		}
	}
};

/**
 * How far out from the starting item a card is, measured on its ring's
 * height: a ring is twice as wide as tall.
 */
const ringHeight = (exploration: DependencyExploration, id: string): number => {
	const [x, y] = positions(exploration)[id];
	return Math.hypot(x / 2, y);
};

describe("exploreNetwork", () => {
	it("starts with the item alone, counting what is left each way", () => {
		const exploration = explore(index, "agent", []);
		expect(positions(exploration)).toEqual({ agent: [0, 0] });
		expect(exploration.graph.edges).toEqual([]);
		expect(exploration.graph.nodeSize).toEqual(nodeSize);
		expect(exploration.itemCount).toBe(1);
		expect(exploration.hidden.get("agent")).toEqual({
			upstream: 2,
			downstream: 1,
		});
		expect(exploration.frontier).toEqual({
			upstream: 2,
			downstream: 1,
			both: 3,
		});
		expect(exploration.revealedIds.size).toBe(0);
		expect(exploration.stepIds.size).toBe(0);
		expect(exploration.anchorId).toBe("agent");
		expect(exploration.trail).toEqual([]);
		expect(exploration.groups).toEqual([]);
		expect(stepBounds(exploration)).toBeNull();
	});

	it("traverses upstream, revealing by type, above the item it started from", () => {
		const exploration = explore(index, "agent", [
			{ kind: "item", id: "agent", direction: "DEPENDENCIES" },
		]);
		expect(drawnIds(exploration)).toEqual(["agent", "model", "vector"]);
		const placed = positions(exploration);
		expect(placed.agent).toEqual([0, 0]);
		expect(placed.model[1]).toBeLessThan(0);
		expect(placed.vector[1]).toBeLessThan(0);
		expect(placed.model[0]).toBeLessThan(placed.vector[0]);
		expectNoOverlap(exploration);
		expect(exploration.graph.edges.map((link) => link.id).sort()).toEqual([
			"agent|model|AGENT_MODEL",
			"agent|vector|KNOWLEDGE",
			"vector|model|EMBEDDER",
		]);
		expect([...exploration.revealedIds].sort()).toEqual([
			"model",
			"vector",
		]);
		expect([...exploration.stepIds].sort()).toEqual([
			"agent",
			"model",
			"vector",
		]);
		expect(exploration.anchorId).toBe("agent");
		expect(stepBounds(exploration)).toEqual(
			getNetworkBounds(exploration.graph),
		);
	});

	it("traverses downstream, revealing an item linked twice once, below the item it started from", () => {
		const exploration = explore(index, "agent", [
			{ kind: "item", id: "agent", direction: "DEPENDENTS" },
		]);
		expect(drawnIds(exploration)).toEqual(["agent", "app"]);
		expect(positions(exploration).agent).toEqual([0, 0]);
		expect(positions(exploration).app[1]).toBeGreaterThan(0);
		expectNoOverlap(exploration);
		expect(exploration.graph.edges).toHaveLength(2);
		expect(exploration.hidden.get("agent")).toEqual({
			upstream: 2,
			downstream: 0,
		});
	});

	it("traverses both ways, upstream first, keeping the order items were revealed in", () => {
		const exploration = explore(index, "agent", [
			{ kind: "item", id: "agent", direction: "BOTH" },
		]);
		expect(drawnIds(exploration)).toEqual([
			"agent",
			"model",
			"vector",
			"app",
		]);
		expect(exploration.itemCount).toBe(4);
		expectNoOverlap(exploration);
	});

	it("counts what each item shown has left, and an item with nothing left as finished", () => {
		const exploration = explore(index, "agent", [
			{ kind: "item", id: "agent", direction: "DEPENDENCIES" },
		]);
		expect(exploration.hidden.get("agent")).toEqual({
			upstream: 0,
			downstream: 1,
		});
		expect(exploration.hidden.get("model")).toEqual({
			upstream: 1,
			downstream: 1,
		});
		expect(exploration.hidden.get("vector")).toEqual({
			upstream: 0,
			downstream: 0,
		});
		expect(exploration.frontier).toEqual({
			upstream: 1,
			downstream: 2,
			both: 3,
		});
	});

	it("traverses from every item shown without traversing the items it reveals", () => {
		const once = explore(index, "model", [
			{ kind: "all", direction: "DEPENDENTS" },
		]);
		expect(drawnIds(once)).toEqual([
			"model",
			"agent",
			"other-agent",
			"vector",
		]);
		expect(positions(once).model).toEqual([0, 0]);
		expectNoOverlap(once);
		expect(once.hidden.get("agent")).toEqual({
			upstream: 0,
			downstream: 1,
		});
		expect(once.anchorId).toBe("model");

		const twice = explore(index, "model", [
			{ kind: "all", direction: "DEPENDENTS" },
			{ kind: "all", direction: "DEPENDENTS" },
		]);
		expect(positions(twice).model).toEqual([0, 0]);
		expect([...twice.revealedIds]).toEqual(["app"]);
		expect([...twice.stepIds].sort()).toEqual(["agent", "app"]);
		expect(twice.frontier).toEqual({ upstream: 1, downstream: 0, both: 1 });
		expectNoOverlap(twice);
	});

	it("draws each item one ring further out than the item that revealed it", () => {
		const exploration = explore(index, "agent", [
			{ kind: "item", id: "agent", direction: "DEPENDENCIES" },
			{ kind: "item", id: "model", direction: "BOTH" },
		]);
		expect([...exploration.revealedIds].sort()).toEqual([
			"guardrail",
			"other-agent",
		]);
		expect(exploration.anchorId).toBe("model");
		expect([...exploration.stepIds].sort()).toEqual([
			"guardrail",
			"model",
			"other-agent",
		]);
		const first = ringHeight(exploration, "model");
		expect(ringHeight(exploration, "vector")).toBeCloseTo(first, -1);
		for (const id of ["guardrail", "other-agent"]) {
			expect(ringHeight(exploration, id)).toBeGreaterThan(
				first + nodeSize.height,
			);
		}
		expect(positions(exploration).agent).toEqual([0, 0]);
		expectNoOverlap(exploration);
	});

	it("draws the same canvas for the same steps", () => {
		const steps = [
			{ kind: "all", direction: "BOTH" },
			{ kind: "all", direction: "BOTH" },
		] as const;
		expect(explore(index, "vector", steps)).toEqual(
			explore(index, "vector", steps),
		);
	});

	it("draws the same canvas whatever order the network lists its items and links in", () => {
		const reversed = buildGraphIndex({
			nodes: [...index.graph.nodes].reverse(),
			edges: [...index.graph.edges].reverse(),
			nodeSize,
		});
		const steps = [
			{ kind: "all", direction: "BOTH" },
			{ kind: "all", direction: "BOTH" },
			{ kind: "all", direction: "BOTH" },
		] as const;
		expect(positions(explore(reversed, "vector", steps))).toEqual(
			positions(explore(index, "vector", steps)),
		);
	});

	it("draws the canvas before a step once that step is taken back", () => {
		const steps: ExplorationStep[] = [
			{ kind: "item", id: "agent", direction: "DEPENDENCIES" },
			{ kind: "item", id: "model", direction: "BOTH" },
		];
		const before = explore(index, "agent", steps.slice(0, 1));
		const after = explore(index, "agent", steps);
		expect(positions(after)).not.toEqual(positions(before));
		expect(explore(index, "agent", steps.slice(0, -1))).toEqual(before);
		expect(positions(explore(index, "agent", []))).toEqual({
			agent: [0, 0],
		});
	});

	it("shows an item beside the item shown it links to that was revealed first, on the side it lies", () => {
		const uses = explore(index, "agent", [{ kind: "show", id: "model" }]);
		expect(drawnIds(uses)).toEqual(["agent", "model"]);
		expect(positions(uses).agent).toEqual([0, 0]);
		expect(positions(uses).model[1]).toBeLessThan(0);
		expect([...uses.revealedIds]).toEqual(["model"]);
		expect(uses.anchorId).toBe("agent");
		expect(stepBounds(uses)).toEqual(getNetworkBounds(uses.graph));

		const usedBy = explore(index, "agent", [{ kind: "show", id: "app" }]);
		expect(positions(usedBy).app[1]).toBeGreaterThan(0);
	});

	it("shows an item linked to nothing shown below everything", () => {
		const exploration = explore(index, "agent", [
			{ kind: "item", id: "agent", direction: "DEPENDENCIES" },
			{ kind: "show", id: "lonely" },
		]);
		const { lonely, ...others } = positions(exploration);
		for (const [, y] of Object.values(others)) {
			expect(lonely[1]).toBeGreaterThan(y + nodeSize.height);
		}
		expect(exploration.anchorId).toBe("agent");
		expect(stepBounds(exploration)).toEqual({
			x: lonely[0],
			y: lonely[1],
			width: 240,
			height: 64,
		});
	});

	it("takes a step about an item not shown, or not in the network, as doing nothing", () => {
		const exploration = explore(index, "agent", [
			{ kind: "item", id: "guardrail", direction: "BOTH" },
			{ kind: "item", id: "nowhere", direction: "BOTH" },
			{ kind: "show", id: "nowhere" },
			{ kind: "show", id: "agent" },
			{ kind: "group", id: "model", way: "DEPENDENTS", family: "CODE" },
			{
				kind: "ungroup",
				id: "nowhere",
				way: "DEPENDENTS",
				family: "CODE",
			},
		]);
		expect(positions(exploration)).toEqual({ agent: [0, 0] });
		expect(exploration.revealedIds.size).toBe(0);
		expect(exploration.trail.map(({ count }) => count)).toEqual([
			0, 0, 0, 0, 0, 0,
		]);
		expect(stepBounds(exploration)).toBeNull();
	});

	it("finds nothing to reveal through a link from an item to itself", () => {
		const exploration = explore(index, "looped", [
			{ kind: "item", id: "looped", direction: "BOTH" },
		]);
		expect(exploration.hidden.get("looped")).toEqual({
			upstream: 0,
			downstream: 0,
		});
		expect(exploration.frontier.both).toBe(0);
		expect(stepBounds(exploration)).toBeNull();
	});

	it("is null when the network has no such item", () => {
		expect(exploreNetwork(index, "nowhere", [])).toBeNull();
	});

	it("keeps a trail of every step and how many items it revealed", () => {
		const steps: ExplorationStep[] = [
			{ kind: "item", id: "agent", direction: "DEPENDENCIES" },
			{ kind: "all", direction: "BOTH" },
			{ kind: "show", id: "lonely" },
			{ kind: "item", id: "nowhere", direction: "BOTH" },
		];
		expect(explore(index, "agent", steps).trail).toEqual([
			{ step: steps[0], count: 2 },
			{ step: steps[1], count: 3 },
			{ step: steps[2], count: 1 },
			{ step: steps[3], count: 0 },
		]);
	});

	it("numbers each card by the step that revealed it, as the trail does", () => {
		const exploration = explore(index, "agent", [
			{ kind: "item", id: "agent", direction: "DEPENDENCIES" },
			{ kind: "all", direction: "BOTH" },
			{ kind: "show", id: "lonely" },
		]);
		expect(Object.fromEntries(exploration.revealedAt)).toEqual({
			model: 1,
			vector: 1,
			app: 2,
			guardrail: 2,
			"other-agent": 2,
			lonely: 3,
		});
		expect(explore(index, "agent", []).revealedAt.size).toBe(0);
	});
});

describe("exploreNetwork groups", () => {
	it("lists the items of one type an item revealed one way as a group to draw, the largest first", () => {
		const exploration = explore(hubIndex, "hub", [FROM_HUB]);
		expect(exploration.groups).toEqual([
			{
				id: APPS_CARD,
				target: APPS,
				memberIds: ["app-1", "app-2", "app-3", "app-4", "app-5"],
				behindCount: 0,
				isGrouped: false,
			},
			{
				id: getGroupCardId(AGENTS),
				target: AGENTS,
				memberIds: ["ag-1", "ag-2"],
				behindCount: 0,
				isGrouped: false,
			},
		]);
		expect(exploration.groupCards.size).toBe(0);
		expect(exploration.groupOf.size).toBe(0);
		expect(exploration.graph.nodes).toHaveLength(8);
	});

	it("draws a group as one card where its items were, linked to the item that revealed them", () => {
		const steps: ExplorationStep[] = [FROM_HUB, { kind: "group", ...APPS }];
		const exploration = explore(hubIndex, "hub", steps);
		expect(drawnIds(exploration)).toEqual([
			"hub",
			APPS_CARD,
			"ag-1",
			"ag-2",
		]);
		const card = exploration.graph.nodes[1];
		expect(card).toMatchObject({
			name: "5 Code Apps",
			type: "CODE",
			kind: "PROJECT",
			missing: false,
		});
		expect(card.y).toBeGreaterThan(0);
		expectNoOverlap(exploration);
		expect(exploration.graph.edges.map((link) => link.id)).toEqual([
			"ag-1|hub|AGENT_MODEL",
			"ag-2|hub|AGENT_MODEL",
			getCardLinkId(APPS_CARD, "hub"),
		]);
		expect(exploration.graph.edges.at(-1)).toMatchObject({
			source: APPS_CARD,
			target: "hub",
			role: "GROUP",
			isAutomatic: false,
		});
		expect(exploration.itemCount).toBe(8);
		expect(exploration.hidden.get("app-1")).toEqual({
			upstream: 2,
			downstream: 0,
		});
		expect(exploration.frontier.upstream).toBe(3);
		expect([...exploration.groupOf.keys()].sort()).toEqual([
			"app-1",
			"app-2",
			"app-3",
			"app-4",
			"app-5",
		]);
		expect(exploration.groupCards.get(APPS_CARD)?.isGrouped).toBe(true);
		expect([...exploration.revealedIds]).toEqual([APPS_CARD]);
		expect([...exploration.stepIds].sort()).toEqual([APPS_CARD, "hub"]);
		expect(exploration.anchorId).toBe("hub");
		expect(exploration.trail[1]).toEqual({ step: steps[1], count: 5 });
	});

	it("draws a group's link in its items' role, automatic, when every link it stands for is", () => {
		const exploration = explore(hubIndex, "hub", [
			FROM_HUB,
			{ kind: "group", ...AGENTS },
		]);
		expect(
			exploration.graph.edges.find(
				(link) =>
					link.id === getCardLinkId(getGroupCardId(AGENTS), "hub"),
			),
		).toMatchObject({ role: "AGENT_MODEL", isAutomatic: true });
	});

	it("draws the links between a group's items and the other cards from its card, one each way", () => {
		const crossed = buildGraphIndex({
			nodes: hubIndex.graph.nodes,
			edges: [
				...hubIndex.graph.edges,
				edge("ag-1", "app-1", "AUTOMATION_NODE"),
				edge("ag-1", "app-2"),
				edge("app-3", "ag-1", "AUTOMATION_NODE"),
			],
			nodeSize,
		});
		const exploration = explore(crossed, "hub", [
			FROM_HUB,
			{ kind: "group", ...APPS },
		]);
		expect(exploration.graph.edges.map((link) => link.id)).toEqual([
			"ag-1|hub|AGENT_MODEL",
			"ag-2|hub|AGENT_MODEL",
			getCardLinkId(APPS_CARD, "hub"),
			getCardLinkId(APPS_CARD, "ag-1"),
			getCardLinkId("ag-1", APPS_CARD),
		]);
		expect(exploration.graph.edges.slice(3)).toMatchObject([
			{
				source: APPS_CARD,
				target: "ag-1",
				role: "AUTOMATION_NODE",
				isAutomatic: true,
			},
			{
				source: "ag-1",
				target: APPS_CARD,
				role: "GROUP",
				isAutomatic: false,
			},
		]);
	});

	it("draws what was revealed through a group's items in its card, and keeps traversing from them", () => {
		const steps: ExplorationStep[] = [
			FROM_HUB,
			{ kind: "item", id: "app-1", direction: "DEPENDENCIES" },
			{ kind: "group", ...APPS },
		];
		const grouped = explore(hubIndex, "hub", steps);
		expect(drawnIds(grouped)).toEqual(["hub", APPS_CARD, "ag-1", "ag-2"]);
		expect(grouped.graph.edges.map((link) => link.id)).toEqual([
			"ag-1|hub|AGENT_MODEL",
			"ag-2|hub|AGENT_MODEL",
			getCardLinkId(APPS_CARD, "hub"),
		]);
		expect(grouped.groupCards.get(APPS_CARD)?.behindCount).toBe(2);
		expect(grouped.groupOf.get("db-1")).toBe(APPS_CARD);
		expect(grouped.itemCount).toBe(10);
		expect(grouped.groups.map(({ id }) => id)).toEqual([
			APPS_CARD,
			getGroupCardId(AGENTS),
		]);

		const further = explore(hubIndex, "hub", [
			...steps,
			{ kind: "all", direction: "DEPENDENCIES" },
		]);
		expect(drawnIds(further)).toEqual(["hub", APPS_CARD, "ag-1", "ag-2"]);
		expect(further.itemCount).toBe(11);
		expect(further.groupCards.get(APPS_CARD)?.behindCount).toBe(3);
		expect([...further.revealedIds]).toEqual([APPS_CARD]);
		expect(further.frontier.both).toBe(0);
	});

	it("numbers a group's card by the step that revealed its first item, and numbers no card by a group step", () => {
		const exploration = explore(hubIndex, "hub", [
			FROM_HUB,
			{ kind: "all", direction: "DEPENDENCIES" },
			{ kind: "group", ...APPS },
		]);
		expect(Object.fromEntries(exploration.revealedAt)).toEqual({
			[APPS_CARD]: 1,
			"ag-1": 1,
			"ag-2": 1,
		});

		const shownFirst = explore(hubIndex, "hub", [
			{ kind: "show", id: "app-2" },
			FROM_HUB,
			{ kind: "group", ...APPS },
		]);
		expect(Object.fromEntries(shownFirst.revealedAt)).toEqual({
			[APPS_CARD]: 1,
			"ag-1": 2,
			"ag-2": 2,
		});
	});

	it("draws an item that joins a group drawn as one card in that card", () => {
		const exploration = explore(hubIndex, "hub", [
			{ kind: "show", id: "app-1" },
			{ kind: "show", id: "app-2" },
			{ kind: "group", ...APPS },
			FROM_HUB,
		]);
		expect(drawnIds(exploration)).toEqual([
			"hub",
			APPS_CARD,
			"ag-1",
			"ag-2",
		]);
		expect(exploration.graph.nodes[1].name).toBe("5 Code Apps");
		expect(exploration.trail[2].count).toBe(2);
		expect([...exploration.revealedIds].sort()).toEqual([
			"ag-1",
			"ag-2",
			APPS_CARD,
		]);
	});

	it("draws a group's items each on its own again once ungrouped, as what the step brought", () => {
		const exploration = explore(hubIndex, "hub", [
			FROM_HUB,
			{ kind: "group", ...APPS },
			{ kind: "ungroup", ...APPS },
		]);
		expect(exploration.graph.nodes).toHaveLength(8);
		expect(exploration.groupCards.size).toBe(0);
		expect([...exploration.revealedIds].sort()).toEqual([
			"app-1",
			"app-2",
			"app-3",
			"app-4",
			"app-5",
		]);
		expect(exploration.stepIds.has("hub")).toBe(true);
		expect(exploration.anchorId).toBe("hub");
		expect(exploration.trail[2].count).toBe(5);
		expect(positions(exploration)).toEqual(
			positions(explore(hubIndex, "hub", [FROM_HUB])),
		);
	});

	it("draws no card for one item, or for a group behind another group's card", () => {
		const databases = {
			id: "app-1",
			way: "DEPENDENCIES",
			family: "DATABASE",
		} as const;
		const one = explore(hubIndex, "hub", [
			FROM_HUB,
			{ kind: "item", id: "app-2", direction: "DEPENDENCIES" },
			{
				kind: "group",
				id: "app-2",
				way: "DEPENDENCIES",
				family: "DATABASE",
			},
		]);
		expect(one.groupCards.size).toBe(0);
		expect(one.revealedIds.size).toBe(0);
		expect(one.trail[2].count).toBe(1);

		const inner: ExplorationStep[] = [
			FROM_HUB,
			{ kind: "item", id: "app-1", direction: "DEPENDENCIES" },
			{ kind: "group", ...databases },
		];
		const nested = explore(hubIndex, "hub", inner);
		expect(nested.groupCards.has(getGroupCardId(databases))).toBe(true);
		expect(nested.graph.edges[0]).toMatchObject({
			id: "app-1|hub|APP_MODEL",
		});
		expect(
			nested.graph.edges.find(
				(link) =>
					link.id ===
					getCardLinkId("app-1", getGroupCardId(databases)),
			),
		).toMatchObject({
			source: "app-1",
			target: getGroupCardId(databases),
			role: "APP_DATABASE",
		});

		const outer = explore(hubIndex, "hub", [
			...inner,
			{ kind: "group", ...APPS },
		]);
		expect([...outer.groupCards.keys()]).toEqual([APPS_CARD]);
		expect(outer.groups.map(({ id }) => id)).toEqual([
			APPS_CARD,
			getGroupCardId(AGENTS),
		]);
		expect(outer.groupOf.get("db-3")).toBe(APPS_CARD);
	});

	it("holds the card an item is drawn in when a step goes from that item", () => {
		const exploration = explore(hubIndex, "hub", [
			FROM_HUB,
			{ kind: "group", ...APPS },
			{ kind: "item", id: "app-2", direction: "DEPENDENCIES" },
		]);
		expect(exploration.anchorId).toBe(APPS_CARD);
		expect([...exploration.revealedIds]).toEqual([APPS_CARD]);
		expect(stepBounds(exploration)).toEqual({
			x: positions(exploration)[APPS_CARD][0],
			y: positions(exploration)[APPS_CARD][1],
			width: 240,
			height: 64,
		});
	});
});

describe("getStepsToDraw", () => {
	const steps: ExplorationStep[] = [FROM_HUB, { kind: "group", ...APPS }];

	it("keeps the steps for an item drawn already, or not in the network", () => {
		expect(getStepsToDraw(hubIndex, "hub", steps, "ag-1")).toBe(steps);
		expect(getStepsToDraw(hubIndex, "hub", steps, "nowhere")).toBe(steps);
	});

	it("shows an item the exploration does not show yet", () => {
		expect(getStepsToDraw(hubIndex, "hub", [], "db-2")).toEqual([
			{ kind: "show", id: "db-2" },
		]);
	});

	it("ungroups the group whose card an item is drawn in", () => {
		const next = getStepsToDraw(hubIndex, "hub", steps, "app-3");
		expect(next).toEqual([...steps, { kind: "ungroup", ...APPS }]);
		expect(drawnIds(explore(hubIndex, "hub", next))).toContain("app-3");
	});

	it("shows an item revealed behind a group's card and ungroups that group", () => {
		const next = getStepsToDraw(hubIndex, "hub", steps, "db-1");
		expect(next).toEqual([
			...steps,
			{ kind: "show", id: "db-1" },
			{ kind: "ungroup", ...APPS },
		]);
		expect(drawnIds(explore(hubIndex, "hub", next))).toContain("db-1");
	});
});

describe("getStepsToGroup", () => {
	it("adds a step that draws the items as one card, or each on its own", () => {
		expect(
			getStepsToGroup(hubIndex, "hub", [FROM_HUB], APPS, true),
		).toEqual([FROM_HUB, { kind: "group", ...APPS }]);
		const grouped: ExplorationStep[] = [
			FROM_HUB,
			{ kind: "group", ...APPS },
			{ kind: "group", ...AGENTS },
		];
		expect(getStepsToGroup(hubIndex, "hub", grouped, APPS, false)).toEqual([
			...grouped,
			{ kind: "ungroup", ...APPS },
		]);
	});

	it("takes back the last step when it did the opposite to the same items", () => {
		expect(
			getStepsToGroup(
				hubIndex,
				"hub",
				[FROM_HUB, { kind: "group", ...APPS }],
				APPS,
				false,
			),
		).toEqual([FROM_HUB]);
		const grouped: ExplorationStep[] = [
			FROM_HUB,
			{ kind: "group", ...APPS },
		];
		expect(
			getStepsToGroup(
				hubIndex,
				"hub",
				[...grouped, { kind: "ungroup", ...APPS }],
				APPS,
				true,
			),
		).toEqual(grouped);
	});

	it("adds the step when taking the last one back would not draw the items as asked", () => {
		const ungrouped: ExplorationStep[] = [
			FROM_HUB,
			{ kind: "ungroup", ...APPS },
		];
		expect(getStepsToGroup(hubIndex, "hub", ungrouped, APPS, true)).toEqual(
			[...ungrouped, { kind: "group", ...APPS }],
		);
		const twice: ExplorationStep[] = [
			FROM_HUB,
			{ kind: "group", ...APPS },
			{ kind: "group", ...APPS },
		];
		expect(getStepsToGroup(hubIndex, "hub", twice, APPS, false)).toEqual([
			...twice,
			{ kind: "ungroup", ...APPS },
		]);
	});
});

describe("getStepBounds", () => {
	const exploration = explore(index, "agent", [
		{ kind: "item", id: "agent", direction: "DEPENDENCIES" },
	]);
	const drawnAt = (placed: Record<string, [number, number]>) =>
		buildGraphIndex({
			nodes: exploration.graph.nodes.flatMap((shown) => {
				const place = placed[shown.id];
				return place ? [{ ...shown, x: place[0], y: place[1] }] : [];
			}),
			edges: [],
			nodeSize,
		});

	it("covers the step's items where a subset draws them", () => {
		expect(
			getStepBounds(
				exploration,
				drawnAt({ agent: [0, 0], vector: [400, 0] }),
			),
		).toEqual({ x: 0, y: 0, width: 640, height: 64 });
	});

	it("is null when nothing the step revealed is drawn", () => {
		expect(
			getStepBounds(exploration, drawnAt({ agent: [0, 0] })),
		).toBeNull();
	});
});

describe("getTraversalCounts", () => {
	it("counts what the exploration does not show yet for an item it shows", () => {
		const exploration = explore(index, "agent", [
			{ kind: "item", id: "agent", direction: "DEPENDENCIES" },
		]);
		expect(getTraversalCounts(index, exploration, "model")).toEqual({
			upstream: 1,
			downstream: 1,
		});
	});

	it("counts every item linked to an item outside the exploration, each once", () => {
		const exploration = explore(index, "model", []);
		expect(getTraversalCounts(index, exploration, "agent")).toEqual({
			upstream: 2,
			downstream: 1,
		});
		expect(getTraversalCounts(index, null, "agent")).toEqual({
			upstream: 2,
			downstream: 1,
		});
	});
});

describe("countExploredFamilies", () => {
	it("counts every item shown by type, the ones in a group's card included", () => {
		const exploration = explore(hubIndex, "hub", [
			FROM_HUB,
			{ kind: "item", id: "app-1", direction: "DEPENDENCIES" },
			{ kind: "group", ...APPS },
		]);
		expect(
			Object.fromEntries(
				countExploredFamilies(
					hubIndex,
					exploration,
					buildGraphIndex(exploration.graph),
				),
			),
		).toEqual({ MODEL: 1, CODE: 5, WORKSPACE: 2, DATABASE: 2 });
	});

	it("counts only the items whose card is drawn", () => {
		const exploration = explore(hubIndex, "hub", [
			FROM_HUB,
			{ kind: "item", id: "app-1", direction: "DEPENDENCIES" },
			{ kind: "group", ...APPS },
		]);
		const withoutAgents = buildGraphIndex({
			...exploration.graph,
			nodes: exploration.graph.nodes.filter(
				(card) => card.type !== "WORKSPACE",
			),
			edges: [],
		});
		expect(
			Object.fromEntries(
				countExploredFamilies(hubIndex, exploration, withoutAgents),
			),
		).toEqual({ MODEL: 1, CODE: 5, DATABASE: 2 });
		const withoutCard = buildGraphIndex({
			...exploration.graph,
			nodes: exploration.graph.nodes.filter(
				(card) => card.id !== APPS_CARD,
			),
			edges: [],
		});
		expect(
			Object.fromEntries(
				countExploredFamilies(hubIndex, exploration, withoutCard),
			),
		).toEqual({ MODEL: 1, WORKSPACE: 2 });
	});
});

describe("searchExploration", () => {
	const exploration = explore(hubIndex, "hub", [
		FROM_HUB,
		{ kind: "item", id: "app-1", direction: "DEPENDENCIES" },
		{ kind: "group", ...APPS },
	]);
	const drawn = buildGraphIndex(exploration.graph);

	it("finds the items shown, the ones in a group's card included, and never the card", () => {
		expect(
			searchExploration(hubIndex, exploration, drawn, "app").sort(),
		).toEqual(["app-1", "app-2", "app-3", "app-4", "app-5"]);
		expect(
			searchExploration(hubIndex, exploration, drawn, "orders"),
		).toEqual(["db-1"]);
		expect(
			searchExploration(hubIndex, exploration, drawn, "code apps"),
		).toEqual([]);
	});

	it("leaves out an item the exploration does not show, or whose card is not drawn", () => {
		expect(
			searchExploration(hubIndex, exploration, drawn, "billing"),
		).toEqual([]);
		const withoutCard = buildGraphIndex({
			...exploration.graph,
			nodes: exploration.graph.nodes.filter(
				(card) => card.id !== APPS_CARD,
			),
			edges: [],
		});
		expect(
			searchExploration(hubIndex, exploration, withoutCard, "app"),
		).toEqual([]);
		expect(
			searchExploration(hubIndex, exploration, withoutCard, "agent 1"),
		).toEqual(["ag-1"]);
	});
});

describe("isSameGroupTarget", () => {
	it("is true for the same item, way and type only", () => {
		expect(isSameGroupTarget(APPS, { ...APPS })).toBe(true);
		expect(isSameGroupTarget(APPS, AGENTS)).toBe(false);
		expect(isSameGroupTarget(APPS, { ...APPS, way: "DEPENDENCIES" })).toBe(
			false,
		);
		expect(isSameGroupTarget(APPS, { ...APPS, id: "app-1" })).toBe(false);
	});
});

describe("describeGroup", () => {
	it("names how many items of which type lie which way from the item", () => {
		expect(
			describeGroup(hubIndex, {
				target: APPS,
				memberIds: ["app-1", "app-2"],
			}),
		).toBe("2 Code Apps That Use Shared Model");
		expect(
			describeGroup(hubIndex, {
				target: {
					id: "app-1",
					way: "DEPENDENCIES",
					family: "DATABASE",
				},
				memberIds: ["db-1", "db-3"],
			}),
		).toBe("2 Databases That App 1 Uses");
	});
});

describe("describeTrailStep", () => {
	it("says what each kind of step did", () => {
		const sentences = (
			[
				[{ kind: "item", id: "hub", direction: "DEPENDENTS" }, 7],
				[{ kind: "item", id: "app-1", direction: "DEPENDENCIES" }, 2],
				[{ kind: "all", direction: "BOTH" }, 1],
				[{ kind: "show", id: "db-2" }, 1],
				[{ kind: "group", ...APPS }, 5],
				[
					{
						kind: "ungroup",
						id: "app-1",
						way: "DEPENDENCIES",
						family: "DATABASE",
					},
					2,
				],
				[{ kind: "show", id: "gone" }, 0],
			] as const
		).map(([step, count]) => describeTrailStep(hubIndex, { step, count }));
		expect(sentences).toEqual([
			"Downstream from Shared Model: 7 revealed",
			"Upstream from App 1: 2 revealed",
			"Both ways from every item: 1 revealed",
			"Showed Billing",
			"Grouped 5 Code Apps that use Shared Model",
			"Ungrouped 2 Databases that App 1 uses",
			"Showed gone",
		]);
	});
});
