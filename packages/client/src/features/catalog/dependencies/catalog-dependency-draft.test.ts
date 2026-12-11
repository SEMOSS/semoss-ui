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
	type DependencyPick,
	type DraftLink,
	getOwnDraftLink,
	getSavedManualLinks,
	getUniqueDependencyName,
	listDraftChanges,
	NAME_LIMIT,
	NAME_TAKEN_MESSAGE,
	removeFromDraft,
	restoreInDraft,
	setDraftLinkDescription,
	setDraftLinkName,
	toDraftPayload,
	validateDependencyNames,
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
	access: "OWN",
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
		edge("owner", "payroll", { access: "GAP" }),
		edge("owner", "model", { role: "AGENT_MODEL", isAutomatic: true }),
		edge("sales", "payroll", { access: "GAP" }),
	],
	hidden: null,
};

const SAVED = getSavedManualLinks(READ);

/** The owner's saved links, one of them saved with another name. */
const savedWithName = (id: string, name: string) =>
	SAVED.map((link) =>
		link.catalog_id === id ? { ...link, dependency_name: name } : link,
	);

/** A target the picker offers, with the user's access to it. */
const LEDGER: DependencyOption = {
	catalog_id: "ledger",
	catalog_type: "DATABASE",
	catalog_name: "Ledger",
	permission_name: "EDIT",
	catalog_global: false,
	catalog_discoverable: true,
};

const LEDGER_PICK: DependencyPick = {
	target: LEDGER,
	description: "Journal entries",
};

/** A database the picker offers, by its id and name. */
const database = (id: string, name: string): DependencyOption => ({
	catalog_id: id,
	catalog_type: "DATABASE",
	catalog_name: name,
});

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

	it("adds a target once, named after it, and brings back one marked for removal with its own name", () => {
		let draft = createDependencyDraft(SAVED);
		draft = addToDraft(draft, LEDGER_PICK);
		draft = addToDraft(draft, { target: LEDGER, description: "Other" });
		expect(
			draft.links.filter((link) => link.catalog_id === "ledger"),
		).toHaveLength(1);
		expect(draft.links.at(-1)).toMatchObject({
			isNew: true,
			dependency_name: "Ledger",
			dependency_description: "Journal entries",
		});
		// brought back with no description given, it keeps its own
		draft = removeFromDraft(draft, "sales");
		draft = addToDraft(draft, {
			target: database("sales", "Sales"),
			description: " ",
		});
		expect(
			draft.links.find((link) => link.catalog_id === "sales"),
		).toMatchObject({
			isRemoved: false,
			dependency_name: "SALES_DB",
			dependency_description: "Orders",
		});
		draft = removeFromDraft(draft, "sales");
		draft = addToDraft(draft, {
			target: database("sales", "Sales"),
			description: "Orders and accounts",
		});
		expect(
			draft.links.find((link) => link.catalog_id === "sales"),
		).toMatchObject({
			dependency_name: "SALES_DB",
			dependency_description: "Orders and accounts",
		});
	});

	it("numbers a target's name another link has, ignoring case, a removed link's too", () => {
		let draft = removeFromDraft(createDependencyDraft(SAVED), "sales");
		draft = addToDraft(draft, {
			target: database("warehouse", "sales_db"),
			description: "",
		});
		draft = addToDraft(draft, {
			target: database("archive", "Sales_DB"),
			description: "",
		});
		expect(
			draft.links.slice(-2).map((link) => link.dependency_name),
		).toEqual(["sales_db 2", "Sales_DB 3"]);
		// so undoing the removal repeats no name
		expect(
			validateDependencyNames(restoreInDraft(draft, "sales").links).size,
		).toBe(0);
	});

	it("drops a new link at once, and keeps a saved one marked until undone", () => {
		let draft = addToDraft(createDependencyDraft(SAVED), LEDGER_PICK);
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

	it("counts a changed description, and a change back to the saved one as none", () => {
		let draft = setDraftLinkDescription(
			createDependencyDraft(SAVED),
			"sales",
			"Orders and accounts",
		);
		expect(listDraftChanges(draft, SAVED)).toHaveLength(1);
		draft = setDraftLinkDescription(draft, "sales", " Orders ");
		expect(listDraftChanges(draft, SAVED)).toHaveLength(0);
	});

	it("flags a saved name used twice, ignoring case, but not on a removed link", () => {
		let draft = createDependencyDraft(savedWithName("payroll", "sales_db"));
		const problems = validateDependencyNames(draft.links);
		expect(problems.get("sales")).toBe(NAME_TAKEN_MESSAGE);
		expect(problems.get("payroll")).toBe(NAME_TAKEN_MESSAGE);
		draft = removeFromDraft(draft, "sales");
		expect(validateDependencyNames(draft.links).size).toBe(0);
	});

	it("flags a saved name that is too long", () => {
		const draft = createDependencyDraft(
			savedWithName("sales", "x".repeat(256)),
		);
		expect(validateDependencyNames(draft.links).get("sales")).toMatch(
			/255/,
		);
	});

	it("saves every link not removed, trimmed, a private one by its id", () => {
		let draft = setDraftLinkDescription(
			createDependencyDraft(SAVED),
			"sales",
			"  Orders and accounts ",
		);
		draft = addToDraft(draft, LEDGER_PICK);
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
				name: "Ledger",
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
		let draft = createDependencyDraft(
			savedWithName("payroll", " Payroll "),
		);
		expect(collectTakenNames(draft.links, "sales")).toEqual(["payroll"]);
		expect(collectTakenNames(draft.links, "payroll")).toEqual(["sales_db"]);
		draft = removeFromDraft(draft, "sales");
		expect(collectTakenNames(draft.links, "payroll")).toEqual([]);
	});
});

const byId = (links: readonly DraftLink[]): ReadonlyMap<string, DraftLink> =>
	new Map(links.map((link) => [link.catalog_id, link]));

describe("dependency aliases", () => {
	it("renames a link, and saves the new name trimmed", () => {
		const draft = setDraftLinkName(
			createDependencyDraft(SAVED),
			"sales",
			" Orders DB ",
		);
		expect(
			draft.links.find((link) => link.catalog_id === "sales"),
		).toMatchObject({ dependency_name: " Orders DB ", isNew: false });
		expect(toDraftPayload(draft)[0]).toEqual({
			id: "sales",
			type: "DATABASE",
			name: "Orders DB",
			description: "Orders",
		});
		expect(validateDependencyNames(draft.links).size).toBe(0);
	});

	it("counts a rename, and a rename back to the saved name as none", () => {
		let draft = setDraftLinkName(
			createDependencyDraft(SAVED),
			"sales",
			"ORDERS",
		);
		draft = setDraftLinkDescription(draft, "sales", "Orders and accounts");
		expect(listDraftChanges(draft, SAVED)).toEqual([
			"SALES: renamed to ORDERS, description changed",
		]);
		draft = setDraftLinkDescription(draft, "sales", "Orders");
		expect(listDraftChanges(draft, SAVED)).toEqual([
			"SALES: renamed to ORDERS",
		]);
		draft = setDraftLinkName(draft, "sales", " SALES_DB ");
		expect(listDraftChanges(draft, SAVED)).toHaveLength(0);
	});

	it("adds a target with the name picked for it, or named after it when that is empty", () => {
		let draft = addToDraft(createDependencyDraft(SAVED), {
			...LEDGER_PICK,
			name: " Journal ",
		});
		draft = addToDraft(draft, {
			target: database("archive", "Archive"),
			name: "  ",
			description: "",
		});
		expect(
			draft.links.slice(-2).map((link) => link.dependency_name),
		).toEqual(["Journal", "Archive"]);
		expect(listDraftChanges(draft, SAVED)).toEqual([
			"Added Ledger as Journal",
			"Added Archive",
		]);
	});

	it("brings back a link marked for removal with the name picked for it", () => {
		let draft = removeFromDraft(createDependencyDraft(SAVED), "sales");
		draft = addToDraft(draft, {
			target: database("sales", "Sales"),
			name: "Orders",
			description: "",
		});
		expect(
			draft.links.find((link) => link.catalog_id === "sales"),
		).toMatchObject({
			isRemoved: false,
			dependency_name: "Orders",
			dependency_description: "Orders",
		});
	});

	it("flags a rename to another link's name, ignoring case and spaces, until it is renamed again", () => {
		let draft = setDraftLinkName(
			createDependencyDraft(SAVED),
			"payroll",
			"  Sales_db ",
		);
		const problems = validateDependencyNames(draft.links);
		expect(problems.get("sales")).toBe(NAME_TAKEN_MESSAGE);
		expect(problems.get("payroll")).toBe(NAME_TAKEN_MESSAGE);
		draft = setDraftLinkName(draft, "payroll", "Payroll");
		expect(validateDependencyNames(draft.links).size).toBe(0);
	});

	it("flags a picked name another link has, ignoring case", () => {
		const draft = addToDraft(createDependencyDraft(SAVED), {
			...LEDGER_PICK,
			name: "sales_DB",
		});
		expect(validateDependencyNames(draft.links).get("ledger")).toBe(
			NAME_TAKEN_MESSAGE,
		);
	});

	it("checks any links' names, leaving out empty ones and removed links", () => {
		const problems = validateDependencyNames([
			{ catalog_id: "a", dependency_name: "Ledger" },
			{ catalog_id: "b", dependency_name: "LEDGER" },
			{ catalog_id: "c", dependency_name: "ledger", isRemoved: true },
			{ catalog_id: "d", dependency_name: "" },
			{ catalog_id: "e", dependency_name: null },
			{ catalog_id: "f", dependency_name: "x".repeat(NAME_LIMIT + 1) },
		]);
		expect([...problems.keys()]).toEqual(["a", "b", "f"]);
		expect(problems.get("f")).toMatch(/255/);
	});
});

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
		let draft = setDraftLinkDescription(
			createDependencyDraft(SAVED),
			"sales",
			" Orders and accounts ",
		);
		draft = removeFromDraft(draft, "payroll");
		draft = addToDraft(draft, LEDGER_PICK);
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
			["owner", "sales", "SALES_DB"],
			["owner", "payroll", null],
			["owner", "ledger", "Ledger"],
		]);
		expect(applied.edges.at(2)?.description).toBe("Orders and accounts");
		// a drafted link keeps what the read said; a new one is the user's own
		// when they can use its target
		expect(applied.edges.map((link) => link.access)).toEqual([
			"OWN",
			"GAP",
			"OWN",
			"GAP",
			"OWN",
		]);
		expect(applied.root).toBe("owner");
	});

	it("reads a new link to a target the user can't use as a gap until it is saved", () => {
		const draft = addToDraft(createDependencyDraft(SAVED), {
			target: {
				catalog_id: "vault",
				catalog_type: "STORAGE",
				catalog_name: "Vault",
				catalog_discoverable: true,
			},
			description: "",
		});
		expect(
			applyDraftToGraph(READ, byId(draft.links)).edges.at(-1),
		).toMatchObject({ target: "vault", access: "GAP" });
	});

	it("reads a public target the user holds no level on as public", () => {
		const draft = addToDraft(createDependencyDraft(SAVED), {
			target: {
				catalog_id: "open",
				catalog_type: "MODEL",
				catalog_name: "Open",
				catalog_global: true,
			},
			description: "",
		});
		const applied = applyDraftToGraph(READ, byId(draft.links));
		expect(applied.nodes.at(-1)).toMatchObject({
			id: "open",
			permission: 3,
			accessSource: "PUBLIC",
		});
		expect(applied.edges.at(-1)).toMatchObject({
			target: "open",
			access: "OWN",
		});
	});
});

describe("listDraftChanges", () => {
	it("says each change in words, one per link", () => {
		let draft = setDraftLinkDescription(
			createDependencyDraft(SAVED),
			"sales",
			"Orders and accounts",
		);
		draft = removeFromDraft(draft, "payroll");
		draft = addToDraft(draft, LEDGER_PICK);
		draft = addToDraft(draft, {
			target: database("ledger-copy", "Ledger"),
			description: "",
		});
		expect(listDraftChanges(draft, SAVED)).toEqual([
			"SALES: description changed",
			"Removed Private Resource",
			"Added Ledger",
			"Added Ledger as Ledger 2",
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
