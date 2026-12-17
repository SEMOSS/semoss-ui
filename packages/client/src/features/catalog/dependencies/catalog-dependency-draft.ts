import type { CatalogDependency } from "@semoss/shared";
import type {
	CatalogDependencyPayload,
	ItemDependencyGraph,
	ItemGraphEdge,
	ItemGraphNode,
} from "@/api/catalog-dependencies";
import {
	canUseDependency,
	getDependencyTypeConfig,
	getGraphNodeAccess,
	getPermissionIdForAccessLevel,
	PRIVATE_DEPENDENCY_NAME,
	toCatalogDependencyPayload,
} from "./catalog-dependency";
import type { CatalogGraphNode } from "./catalog-dependency-graph";

/** The longest name a manual dependency can have. */
export const NAME_LIMIT = 255;

/** What a name past the limit reads. */
export const NAME_LIMIT_MESSAGE = `Use ${NAME_LIMIT} characters or fewer`;

/** What a name another link of the same owner has reads. */
export const NAME_TAKEN_MESSAGE = "Another dependency already has this name";

/** One manual dependency while its owner's dependencies are edited. */
export interface DraftLink {
	/** The target's id */
	readonly catalog_id: string;
	/** The target's specific type */
	readonly catalog_type: string;
	/** The target's name as the user sees it */
	readonly catalog_name: string;
	/** An engine's subtype */
	readonly catalog_subtype?: string;
	/** The user's level on a target added in this edit, as the picker read it */
	readonly permission_name?: CatalogDependency["permission_name"];
	/** Whether a target added in this edit is public */
	readonly catalog_global?: boolean;
	/** Whether a target added in this edit is discoverable */
	readonly catalog_discoverable?: boolean;
	/**
	 * The link's name, unique per owner, which a Code app reads the target's
	 * id by. A link added here is named after its target
	 * (`getUniqueDependencyName`); a link saved before names were required
	 * can have none, as empty
	 */
	readonly dependency_name: string;
	/** What the link is for; empty for none */
	readonly dependency_description: string;
	/** Whether it was added in this edit */
	readonly isNew: boolean;
	/** Whether it is to be removed on save; kept until then, so it can be undone */
	readonly isRemoved: boolean;
}

/** The owner's manual dependencies while they are edited. */
export interface DependencyDraft {
	/** One link per target, in the order they were added */
	readonly links: readonly DraftLink[];
}

/** A target to add, as the picker offers it, with the user's access to it. */
export type DependencyOption = Pick<
	CatalogDependency,
	| "catalog_id"
	| "catalog_name"
	| "catalog_type"
	| "catalog_subtype"
	| "permission_name"
	| "catalog_global"
	| "catalog_discoverable"
>;

/**
 * A target picked in the Add Dependencies dialog, with its link's name and
 * what it is for.
 */
export interface DependencyPick {
	/** The target */
	readonly target: DependencyOption;
	/**
	 * The link's name, the alias a Code app reads the target's id by. Left out
	 * or empty, the link is named after its target (`getUniqueDependencyName`)
	 */
	readonly name?: string;
	/** What the link is for; empty for none */
	readonly description: string;
}

/** One of an owner's manual links as saved, which a draft starts from. */
export interface SavedManualLink {
	/** The target's id */
	readonly catalog_id: string;
	/** The target's specific type */
	readonly catalog_type: string;
	/** The target's name as the user sees it */
	readonly catalog_name: string;
	/** An engine's subtype */
	readonly catalog_subtype?: string;
	/** The link's name; null for a link saved before names were required */
	readonly dependency_name: string | null;
	/** What the link is for; null for none */
	readonly dependency_description: string | null;
}

/**
 * The owner's manual links as saved, from the graph read around it: its own
 * links a person added, each with its target. A target private to the user is
 * named "Private Resource" and keeps its id, so a save never drops it.
 *
 * @param read - The graph around the owner.
 * @returns Its manual links, in the order sent.
 */
export const getSavedManualLinks = (
	read: ItemDependencyGraph,
): SavedManualLink[] => {
	const byId = new Map(read.nodes.map((node) => [node.id, node]));
	return read.edges.flatMap((edge) => {
		const target = byId.get(edge.target);
		return edge.source === read.root && !edge.isAutomatic && target
			? [
					{
						catalog_id: target.id,
						catalog_type: target.type,
						catalog_name: target.isPrivate
							? PRIVATE_DEPENDENCY_NAME
							: target.name || target.id,
						catalog_subtype: target.subtype ?? undefined,
						dependency_name: edge.name,
						dependency_description: edge.description,
					},
				]
			: [];
	});
};

/**
 * A draft of an owner's manual dependencies, from the links as saved.
 *
 * @param saved - The owner's manual links.
 * @returns The draft.
 */
export const createDependencyDraft = (
	saved: readonly SavedManualLink[],
): DependencyDraft => ({
	links: saved.map((link) => ({
		catalog_id: link.catalog_id,
		catalog_type: link.catalog_type,
		catalog_name: link.catalog_name,
		catalog_subtype: link.catalog_subtype,
		dependency_name: link.dependency_name ?? "",
		dependency_description: link.dependency_description ?? "",
		isNew: false,
		isRemoved: false,
	})),
});

/**
 * Adds a picked target. Its link takes the name picked with it, or else is
 * named after the target: the target's name, numbered when another link in
 * the draft has it. The names of links marked for removal count too, so
 * undoing a removal never repeats a name. One already in the draft is left as
 * it is; one marked for removal is brought back with its own name, or the
 * name picked, and with the description given, when one is.
 *
 * @param draft - The draft.
 * @param pick - The target, its link's name and what it is for.
 * @returns The new draft.
 */
export const addToDraft = (
	draft: DependencyDraft,
	{ target, name: pickedName = "", description }: DependencyPick,
): DependencyDraft => {
	const existing = draft.links.find(
		(link) => link.catalog_id === target.catalog_id,
	);
	if (existing) {
		if (!existing.isRemoved) {
			return draft;
		}
		const restored = restoreInDraft(draft, target.catalog_id);
		const renamed = pickedName.trim()
			? setDraftLinkName(restored, target.catalog_id, pickedName)
			: restored;
		return description.trim()
			? setDraftLinkDescription(renamed, target.catalog_id, description)
			: renamed;
	}
	const name = target.catalog_name || target.catalog_id;
	const takenNames = draft.links
		.map((link) => normalizeDependencyName(link.dependency_name))
		.filter((taken) => taken !== "");
	return {
		links: [
			...draft.links,
			{
				catalog_id: target.catalog_id,
				catalog_type: target.catalog_type,
				catalog_name: name,
				catalog_subtype: target.catalog_subtype,
				permission_name: target.permission_name,
				catalog_global: target.catalog_global,
				catalog_discoverable: target.catalog_discoverable,
				dependency_name:
					pickedName.trim() ||
					getUniqueDependencyName(name, takenNames),
				dependency_description: description,
				isNew: true,
				isRemoved: false,
			},
		],
	};
};

/**
 * Removes a target: one added in this edit goes at once; a saved one is
 * marked, and goes on save, so it can be undone until then.
 *
 * @param draft - The draft.
 * @param id - The target's id.
 * @returns The new draft.
 */
export const removeFromDraft = (
	draft: DependencyDraft,
	id: string,
): DependencyDraft => ({
	links: draft.links.flatMap((link) =>
		link.catalog_id !== id
			? [link]
			: link.isNew
				? []
				: [{ ...link, isRemoved: true }],
	),
});

/**
 * Brings back a target marked for removal.
 *
 * @param draft - The draft.
 * @param id - The target's id.
 * @returns The new draft.
 */
export const restoreInDraft = (
	draft: DependencyDraft,
	id: string,
): DependencyDraft => ({
	links: draft.links.map((link) =>
		link.catalog_id === id ? { ...link, isRemoved: false } : link,
	),
});

/**
 * Changes what a link is for.
 *
 * @param draft - The draft.
 * @param id - The target's id.
 * @param description - The new description; empty for none.
 * @returns The new draft.
 */
export const setDraftLinkDescription = (
	draft: DependencyDraft,
	id: string,
	description: string,
): DependencyDraft => ({
	links: draft.links.map((link) =>
		link.catalog_id === id
			? { ...link, dependency_description: description }
			: link,
	),
});

/**
 * Renames a link: the alias a Code app reads its target's id by. The draft
 * keeps the name as typed; `validateDependencyNames` says when another link
 * has it, and the save payload trims it.
 *
 * @param draft - The draft.
 * @param id - The target's id.
 * @param name - The new name.
 * @returns The new draft.
 */
export const setDraftLinkName = (
	draft: DependencyDraft,
	id: string,
	name: string,
): DependencyDraft => ({
	links: draft.links.map((link) =>
		link.catalog_id === id ? { ...link, dependency_name: name } : link,
	),
});

/**
 * The name a new manual link gets when no one types one: the target's name,
 * or the name with " 2", " 3" and so on after it when another link has it,
 * kept to the name limit. A name is required, and unique per owner ignoring
 * case. The Add Dependencies dialog and the Code workbench's Engines panel
 * both name links this way.
 *
 * @param base - The name to start from, such as the target's name.
 * @param takenNames - The names in use, trimmed and in lower case.
 * @returns A name no other link has.
 */
export const getUniqueDependencyName = (
	base: string,
	takenNames: readonly string[],
): string => {
	const start = base.trim().slice(0, NAME_LIMIT) || "Dependency";
	const taken = new Set(takenNames);
	if (!taken.has(start.toLowerCase())) {
		return start;
	}
	for (let count = 2; ; count += 1) {
		const suffix = ` ${count}`;
		const name = `${start.slice(0, NAME_LIMIT - suffix.length)}${suffix}`;
		if (!taken.has(name.toLowerCase())) {
			return name;
		}
	}
};

/**
 * The form a dependency name is compared in: trimmed and in lower case, so a
 * repeat is found ignoring case and spaces at the ends, as the backend does.
 *
 * @param name - The name; empty for none.
 * @returns The name to compare.
 */
export const normalizeDependencyName = (
	name: string | null | undefined,
): string => (name ?? "").trim().toLowerCase();

/**
 * The names a set of links has, to check a name against: each normalized,
 * leaving out empty names, links marked for removal, and one link's own.
 *
 * @param links - The links, such as a draft's or an owner's saved rows.
 * @param exceptId - The target whose own name is left out.
 * @returns The names in use.
 */
export const collectTakenNames = (
	links: Iterable<{
		readonly catalog_id: string;
		readonly dependency_name?: string | null;
		readonly isRemoved?: boolean;
	}>,
	exceptId?: string,
): string[] =>
	[...links].flatMap((link) => {
		const name = normalizeDependencyName(link.dependency_name);
		return link.isRemoved || link.catalog_id === exceptId || !name
			? []
			: [name];
	});

/**
 * What is wrong with a manual dependency's name, if anything: too long, or
 * one another link has. An empty name is not checked here, as a link saved
 * before names were required has none.
 *
 * @param name - The name.
 * @param isTaken - Whether another link has a name, given normalized.
 * @returns The problem's message, or undefined when the name will do.
 */
const getDependencyNameProblem = (
	name: string,
	isTaken: (normalized: string) => boolean,
): string | undefined => {
	const trimmed = name.trim();
	if (trimmed.length > NAME_LIMIT) {
		return NAME_LIMIT_MESSAGE;
	}
	return trimmed && isTaken(normalizeDependencyName(trimmed))
		? NAME_TAKEN_MESSAGE
		: undefined;
};

/**
 * What is wrong with some links' names, by target: a name another of them has
 * (ignoring case and spaces at the ends), or one too long. Links marked for
 * removal are not checked. Each name is counted once.
 *
 * @param links - The links, each with its target's id and its name.
 * @returns Each problem's message, by target id; empty when all will do.
 */
export const validateDependencyNames = (
	links: readonly {
		readonly catalog_id: string;
		readonly dependency_name?: string | null;
		readonly isRemoved?: boolean;
	}[],
): ReadonlyMap<string, string> => {
	const counts = new Map<string, number>();
	for (const name of collectTakenNames(links)) {
		counts.set(name, (counts.get(name) ?? 0) + 1);
	}
	const problems = new Map<string, string>();
	for (const link of links) {
		if (link.isRemoved) {
			continue;
		}
		// a name counted more than once is another link's too
		const problem = getDependencyNameProblem(
			link.dependency_name ?? "",
			(name) => (counts.get(name) ?? 0) > 1,
		);
		if (problem) {
			problems.set(link.catalog_id, problem);
		}
	}
	return problems;
};

/**
 * The changes the draft holds against the links as saved, one per link, in
 * words for the change count's tooltip: each target added (with its name when
 * it is not the target's own), each removed, and each saved link renamed or
 * whose description changed.
 *
 * @param draft - The draft.
 * @param saved - The owner's manual links as saved.
 * @returns One sentence per change, in the draft's order.
 */
export const listDraftChanges = (
	draft: DependencyDraft,
	saved: readonly SavedManualLink[],
): string[] => {
	const savedById = new Map(saved.map((row) => [row.catalog_id, row]));
	return draft.links.flatMap((link) => {
		const name = link.dependency_name.trim();
		if (link.isNew) {
			return [
				name && name !== link.catalog_name
					? `Added ${link.catalog_name} as ${name}`
					: `Added ${link.catalog_name}`,
			];
		}
		if (link.isRemoved) {
			return [`Removed ${link.catalog_name}`];
		}
		const row = savedById.get(link.catalog_id);
		if (!row) {
			return [];
		}
		const changes = [
			...((row.dependency_name ?? "") !== name
				? [`renamed to ${name}`]
				: []),
			...((row.dependency_description ?? "") !==
			link.dependency_description.trim()
				? ["description changed"]
				: []),
		];
		return changes.length > 0
			? [`${link.catalog_name}: ${changes.join(", ")}`]
			: [];
	});
};

/**
 * The save payload: every link not marked for removal, each with its name and
 * description trimmed and left out when empty.
 *
 * @param draft - The draft.
 * @returns The `SetCatalogDependencies` entries.
 */
export const toDraftPayload = (
	draft: DependencyDraft,
): CatalogDependencyPayload[] =>
	draft.links
		.filter((link) => !link.isRemoved)
		.map((link) => toCatalogDependencyPayload(link));

/**
 * The owner's own manual link to a node, while the links are edited: only a
 * direct dependency of the owner can be one.
 *
 * @param node - The node.
 * @param links - The draft's links, by target id; null when not editing.
 * @returns The link, or undefined when the node has none to edit.
 */
export const getOwnDraftLink = (
	node: Pick<CatalogGraphNode, "id" | "side" | "depth">,
	links: ReadonlyMap<string, DraftLink> | null,
): DraftLink | undefined =>
	node.side === "DEPENDENCIES" && node.depth === 1
		? links?.get(node.id)
		: undefined;

/**
 * The owner's graph with the draft in place of its manual links. Removed
 * links stay, so they can be undone, and a target the graph did not have is
 * drawn from what the picker gave, the user's access to it included, so it
 * reads as every other dependency does. A drafted link keeps how the user
 * gets through it when the read sent it; a new one is theirs when they can
 * use its target, and a gap otherwise, until a save reads it again.
 *
 * @param read - The graph around the owner, as read.
 * @param links - The draft's links, by target id; null when not editing.
 * @returns The graph to draw.
 */
export const applyDraftToGraph = (
	read: ItemDependencyGraph,
	links: ReadonlyMap<string, DraftLink> | null,
): ItemDependencyGraph => {
	if (!links) {
		return read;
	}
	const known = new Set(read.nodes.map((node) => node.id));
	const drafted = [...links.values()];
	// how the read says the user gets through each link it sent, so a drafted
	// link the read already had keeps that answer
	const readAccess = new Map(
		read.edges.map((edge) => [edge.id, edge.access]),
	);
	// a target the read did not have is drawn from what the picker gave
	const nodes = [
		...read.nodes,
		...drafted
			.filter((link) => !known.has(link.catalog_id))
			.map((link): ItemGraphNode => {
				const permission = getPermissionIdForAccessLevel(
					link.permission_name,
				);
				const isGlobal = link.catalog_global ?? false;
				return {
					id: link.catalog_id,
					kind: getDependencyTypeConfig(link.catalog_type).kind,
					type: link.catalog_type,
					subtype: link.catalog_subtype ?? null,
					name: link.catalog_name,
					description: null,
					discoverable: link.catalog_discoverable ?? false,
					global: isGlobal,
					dateCreated: null,
					side: "DEPENDENCIES",
					depth: 1,
					// the picker lists only items the user can see
					isPrivate: false,
					tags: [],
					permission: permission ?? (isGlobal ? 3 : null),
					accessSource: permission
						? "DIRECT"
						: isGlobal
							? "PUBLIC"
							: null,
					requestedPermission: null,
				};
			}),
	];
	const nodeById = new Map(nodes.map((node) => [node.id, node]));
	return {
		...read,
		nodes,
		edges: [
			// the owner's manual links are the draft's to draw; every other link
			// stays as read
			...read.edges.filter(
				(edge) => edge.source !== read.root || edge.isAutomatic,
			),
			...drafted.map((link): ItemGraphEdge => {
				const id = `${read.root}|${link.catalog_id}|MANUAL`;
				const target = nodeById.get(link.catalog_id);
				// a new link is the user's own when they can use its target, and a gap
				// otherwise, until a save reads the graph again
				const canUseTarget =
					target !== undefined &&
					canUseDependency(getGraphNodeAccess(target));
				return {
					id,
					source: read.root,
					target: link.catalog_id,
					role: "MANUAL",
					isAutomatic: false,
					name: link.dependency_name.trim() || null,
					description: link.dependency_description.trim() || null,
					isDelegated: false,
					delegatedPermission: null,
					access:
						readAccess.get(id) ?? (canUseTarget ? "OWN" : "GAP"),
				};
			}),
		],
	};
};
