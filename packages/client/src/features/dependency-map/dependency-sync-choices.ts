import {
	type DependencyFamily,
	type DependencyGraphIndex,
	FAMILY_ORDER,
	getDependencyFamily,
} from "./dependency-graph";

/**
 * The project types whose saved configuration names their automatic
 * dependencies: an agent's tools and models, an automation's steps, a blocks
 * app's blocks and a code app's files. Every engine type has some too.
 */
const SYNCED_PROJECT_TYPES: ReadonlySet<string> = new Set([
	"WORKSPACE",
	"AUTOMATION",
	"BLOCKS",
	"CODE",
]);

/** One item Sync Automatic Dependencies can read. */
export interface SyncChoice {
	/** Its engine or project id, sent to the sync */
	readonly id: string;
	/** Its name, or its id when it has none */
	readonly name: string;
	/** Its catalog type, such as MODEL or CODE */
	readonly type: string;
	/** The type it is drawn as on the map */
	readonly family: DependencyFamily;
	/** Its name and id, lower-cased, for search */
	readonly searchText: string;
}

/**
 * The items the sync can read: every engine, agent, automation, blocks app
 * and code app on the admin network that still exists, in legend order and
 * then by name.
 *
 * @param index - The admin network.
 * @returns The items, in the order the dialog lists them.
 */
export const getSyncChoices = (index: DependencyGraphIndex): SyncChoice[] =>
	index.graph.nodes
		.filter(
			(node) =>
				!node.missing &&
				(node.kind === "ENGINE" || SYNCED_PROJECT_TYPES.has(node.type)),
		)
		.map((node) => {
			const name = node.name || node.id;
			return {
				id: node.id,
				name,
				type: node.type,
				family:
					index.families.get(node.id) ??
					getDependencyFamily(node.type),
				searchText: `${name}\n${node.id}`.toLowerCase(),
			};
		})
		.sort(
			(a, b) =>
				FAMILY_ORDER.indexOf(a.family) -
					FAMILY_ORDER.indexOf(b.family) ||
				a.name.localeCompare(b.name) ||
				a.id.localeCompare(b.id),
		);

/**
 * The items a search and a type keep, in the order given.
 *
 * @param choices - The items.
 * @param query - Text to find in a name or id; blank keeps every item.
 * @param family - The one type to keep, or null for every type.
 * @returns The items kept.
 */
export const filterSyncChoices = (
	choices: readonly SyncChoice[],
	query: string,
	family: DependencyFamily | null,
): SyncChoice[] => {
	const needle = query.trim().toLowerCase();
	return choices.filter(
		(choice) =>
			(family === null || choice.family === family) &&
			(needle === "" || choice.searchText.includes(needle)),
	);
};

/**
 * How many items of each type the sync can read, for the type filter.
 *
 * @param choices - The items.
 * @returns Each type's count; a type with none is left out.
 */
export const countSyncChoices = (
	choices: readonly SyncChoice[],
): ReadonlyMap<DependencyFamily, number> => {
	const counts = new Map<DependencyFamily, number>();
	for (const choice of choices) {
		counts.set(choice.family, (counts.get(choice.family) ?? 0) + 1);
	}
	return counts;
};
