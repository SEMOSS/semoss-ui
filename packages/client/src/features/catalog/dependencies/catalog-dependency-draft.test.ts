import { describe, expect, it } from "vitest";
import type {
	ItemDependencyGraph,
	ItemGraphEdge,
	ItemGraphNode,
} from "@/api/catalog-dependencies";
import {
	addToDraft,
	applyDraftToGraph,
	collectTakenNames,
	createDependencyDraft,
	type DependencyOption,
	type DraftLink,
	getOwnDraftLink,
	getSavedManualLinks,
	getUniqueDependencyName,
	listDraftChanges,
	NAME_LIMIT,
	NAME_TAKEN_MESSAGE,
	removeFromDraft,
	restoreInDraft,
	toDraftPayload,
	updateDraftLink,
	validateDependencyDraft,
} from "./catalog-dependency-draft";

const item = (
	id: string,
	fields: Partial<ItemGraphNode> = {},
): ItemGraphNode => ({
	id,
	kind: "ENGINE",
	type: "DATABASE",
	subtype: null,
	name: id.toUpperCase(),
	description: null,
	discoverable: false,
	global: false,
	dateCreated: null,
	side: "DEPENDENCIES",
	depth: 1,
	isPrivate: false,
	tags: [],
	permission: 3,
	accessSource: "DIRECT",
	requestedPermission: null,
	...fields,
});

const edge = (
	source: string,
	target: string,
	fields: Partial<ItemGraphEdge> = {},
): ItemGraphEdge => ({
	id: `${source}|${target}|${fields.role ?? "MANUAL"}`,
	source,
	target,
	role: "MANUAL",
	isAutomatic: false,
	name: null,
	description: null,
	isDelegated: false,
	delegatedPermission: null,
	...fields,
});

/**
 * The graph around the owner: two manual links, one to a database private to
 * the user, an automatic one, and a link of one of its dependencies.
 */
const READ: ItemDependencyGraph = {
	root: "owner",
	nodes: [
		item("owner", {
			kind: "PROJECT",
			type: "CODE",
			side: "ROOT",
			depth: 0,
		}),
		item("sales"),
		item("payroll", {
			name: "",
			isPrivate: true,
			permission: null,
			accessSource: null,
		}),
		item("model", { type: "MODEL" }),
	],
	edges: [
		edge("owner", "sales", { name: "SALES_DB", description: "Orders" }),
		edge("owner", "payroll"),
		edge("owner", "model", { role: "AGENT_MODEL", isAutomatic: true }),
		edge("sales", "payroll"),
	],
	hidden: null,
};

const SAVED = getSavedManualLinks(READ);

/** A target the picker offers, with the user's access to it. */
const LEDGER: DependencyOption = {
	catalog_id: "ledger",
	catalog_type: "DATABASE",
	catalog_name: "Ledger",
	permission_name: "EDIT",
	catalog_global: false,
	catalog_discoverable: true,
};

const LEDGER_FIELDS = {
	dependency_name: "LEDGER",
	dependency_description: "Journal entries",
};

describe("dependency draft", () => {
	it('starts from the owner\'s manual links only, a private one named "Private Resource"', () => {
		const draft = createDependencyDraft(SAVED);
		expect(draft.links.map((link) => link.catalog_id)).toEqual([
			"sales",
			"payroll",
		]);
		expect(draft.links[1]?.catalog_name).toBe("Private Resource");
		expect(listDraftChanges(draft, SAVED)).toHaveLength(0);
	});

	it("adds a target once, with its name, and brings back one marked for removal", () => {
		let draft = createDependencyDraft(SAVED);
		draft = addToDraft(draft, LEDGER, LEDGER_FIELDS);
		draft = addToDraft(draft, LEDGER, {
			dependency_name: "OTHER",
			dependency_description: "",
		});
		expect(
			draft.links.filter((link) => link.catalog_id === "ledger"),
		).toHaveLength(1);
		expect(draft.links.at(-1)).toMatchObject({
			isNew: true,
			dependency_name: "LEDGER",
			dependency_description: "Journal entries",
		});
		draft = removeFromDraft(draft, "sales");
		draft = addToDraft(
			draft,
			{
				catalog_id: "sales",
				catalog_type: "DATABASE",
				catalog_name: "Sales",
			},
			{ dependency_name: "ORDERS", dependency_description: "" },
		);
		expect(
			draft.links.find((link) => link.catalog_id === "sales"),
		).toMatchObject({ isRemoved: false, dependency_name: "ORDERS" });
	});

	it("drops a new link at once, and keeps a saved one marked until undone", () => {
		let draft = addToDraft(
			createDependencyDraft(SAVED),
			LEDGER,
			LEDGER_FIELDS,
		);
		draft = removeFromDraft(draft, "ledger");
		expect(draft.links.some((link) => link.catalog_id === "ledger")).toBe(
			false,
		);
		draft = removeFromDraft(draft, "sales");
		expect(
			draft.links.find((link) => link.catalog_id === "sales")?.isRemoved,
		).toBe(true);
		expect(listDraftChanges(draft, SAVED)).toHaveLength(1);
		draft = restoreInDraft(draft, "sales");
		expect(listDraftChanges(draft, SAVED)).toHaveLength(0);
	});

	it("counts a renamed link, and a rename back to the saved name as none", () => {
		let draft = updateDraftLink(createDependencyDraft(SAVED), "sales", {
			dependency_name: "WAREHOUSE",
		});
		expect(listDraftChanges(draft, SAVED)).toHaveLength(1);
		draft = updateDraftLink(draft, "sales", {
			dependency_name: " SALES_DB ",
		});
		expect(listDraftChanges(draft, SAVED)).toHaveLength(0);
	});

	it("flags a name used twice, ignoring case, but not on a removed link", () => {
		let draft = updateDraftLink(createDependencyDraft(SAVED), "payroll", {
			dependency_name: "sales_db",
		});
		const problems = validateDependencyDraft(draft);
		expect(problems.get("sales")).toBe(NAME_TAKEN_MESSAGE);
		expect(problems.get("payroll")).toBe(NAME_TAKEN_MESSAGE);
		draft = removeFromDraft(draft, "sales");
		expect(validateDependencyDraft(draft).size).toBe(0);
	});

	it("flags a name that is too long", () => {
		const draft = updateDraftLink(createDependencyDraft(SAVED), "sales", {
			dependency_name: "x".repeat(256),
		});
		expect(validateDependencyDraft(draft).get("sales")).toMatch(/255/);
	});

	it("saves every link not removed, trimmed, a private one by its id", () => {
		let draft = updateDraftLink(createDependencyDraft(SAVED), "sales", {
			dependency_description: "  Orders and accounts ",
		});
		draft = addToDraft(draft, LEDGER, LEDGER_FIELDS);
		draft = removeFromDraft(draft, "payroll");
		expect(toDraftPayload(draft)).toEqual([
			{
				id: "sales",
				type: "DATABASE",
				name: "SALES_DB",
				description: "Orders and accounts",
			},
			{
				id: "ledger",
				type: "DATABASE",
				name: "LEDGER",
				description: "Journal entries",
			},
		]);
		expect(toDraftPayload(restoreInDraft(draft, "payroll"))).toContainEqual(
			{
				id: "payroll",
				type: "DATABASE",
			},
		);
	});

	it("lists the other links' names, trimmed and in lower case", () => {
		let draft = updateDraftLink(createDependencyDraft(SAVED), "payroll", {
			dependency_name: " Payroll ",
		});
		expect(collectTakenNames(draft.links, "sales")).toEqual(["payroll"]);
		expect(collectTakenNames(draft.links, "payroll")).toEqual(["sales_db"]);
		draft = removeFromDraft(draft, "sales");
		expect(collectTakenNames(draft.links, "payroll")).toEqual([]);
	});
});

const byId = (links: readonly DraftLink[]): ReadonlyMap<string, DraftLink> =>
	new Map(links.map((link) => [link.catalog_id, link]));

describe("getOwnDraftLink", () => {
	it("finds the owner's own link only", () => {
		const links = byId(createDependencyDraft(SAVED).links);
		expect(
			getOwnDraftLink(
				{ id: "sales", side: "DEPENDENCIES", depth: 1 },
				links,
			)?.catalog_id,
		).toBe("sales");
		expect(
			getOwnDraftLink(
				{ id: "sales", side: "DEPENDENCIES", depth: 2 },
				links,
			),
		).toBeUndefined();
		expect(
			getOwnDraftLink(
				{ id: "sales", side: "DEPENDENTS", depth: 1 },
				links,
			),
		).toBeUndefined();
		expect(
			getOwnDraftLink(
				{ id: "sales", side: "DEPENDENCIES", depth: 1 },
				null,
			),
		).toBeUndefined();
	});
});

describe("applyDraftToGraph", () => {
	it("leaves the graph as read when not editing", () => {
		expect(applyDraftToGraph(READ, null)).toBe(READ);
	});

	it("puts the draft in place of the owner's manual links", () => {
		let draft = updateDraftLink(createDependencyDraft(SAVED), "sales", {
			dependency_name: " WAREHOUSE ",
		});
		draft = removeFromDraft(draft, "payroll");
		draft = addToDraft(draft, LEDGER, LEDGER_FIELDS);
		const applied = applyDraftToGraph(READ, byId(draft.links));
		// the new target is drawn from the picker, with the user's access to it
		expect(applied.nodes.at(-1)).toMatchObject({
			id: "ledger",
			kind: "ENGINE",
			type: "DATABASE",
			name: "Ledger",
			side: "DEPENDENCIES",
			depth: 1,
			isPrivate: false,
			permission: 2,
			accessSource: "DIRECT",
			global: false,
			discoverable: true,
		});
		// the automatic link and a dependency's own link stay as they were;
		// the removed link stays, so it can be undone
		expect(
			applied.edges.map((link) => [link.source, link.target, link.name]),
		).toEqual([
			["owner", "model", null],
			["sales", "payroll", null],
			["owner", "sales", "WAREHOUSE"],
			["owner", "payroll", null],
			["owner", "ledger", "LEDGER"],
		]);
		expect(applied.root).toBe("owner");
	});

	it("reads a public target the user holds no level on as public", () => {
		const draft = addToDraft(
			createDependencyDraft(SAVED),
			{
				catalog_id: "open",
				catalog_type: "MODEL",
				catalog_name: "Open",
				catalog_global: true,
			},
			LEDGER_FIELDS,
		);
		expect(
			applyDraftToGraph(READ, byId(draft.links)).nodes.at(-1),
		).toMatchObject({ id: "open", permission: 3, accessSource: "PUBLIC" });
	});
});

describe("listDraftChanges", () => {
	it("says each change in words, one per link", () => {
		let draft = updateDraftLink(createDependencyDraft(SAVED), "sales", {
			dependency_name: "WAREHOUSE",
			dependency_description: "Orders and accounts",
		});
		draft = removeFromDraft(draft, "payroll");
		draft = addToDraft(draft, LEDGER, LEDGER_FIELDS);
		expect(listDraftChanges(draft, SAVED)).toEqual([
			"SALES: renamed to WAREHOUSE, description changed",
			"Removed Private Resource",
			"Added Ledger as LEDGER",
		]);
	});
});

describe("getUniqueDependencyName", () => {
	it("names a link after its target, numbering a name another link has", () => {
		expect(getUniqueDependencyName(" Ledger ", [])).toBe("Ledger");
		expect(getUniqueDependencyName("Ledger", ["ledger"])).toBe("Ledger 2");
		expect(getUniqueDependencyName("Ledger", ["ledger", "ledger 2"])).toBe(
			"Ledger 3",
		);
		expect(getUniqueDependencyName("  ", [])).toBe("Dependency");
	});

	it("keeps a numbered name to the name limit", () => {
		const long = "x".repeat(NAME_LIMIT);
		const name = getUniqueDependencyName(long, [long]);
		expect(name).toHaveLength(NAME_LIMIT);
		expect(name.endsWith(" 2")).toBe(true);
	});
});
