import type {
	DependencyDirection,
	DependencyGraph,
	DependencyGraphEdge,
	DependencyGraphNode,
} from "@/api/dependency-map";
import {
	DEPENDENCY_FAMILIES,
	type DependencyFamily,
	type DependencyGraphIndex,
	FAMILY_ORDER,
	getNetworkBounds,
	type NetworkBounds,
	searchNodes,
} from "./dependency-graph";
import {
	getRadialLayout,
	type RadialLayoutItem,
} from "./dependency-radial-layout";

/**
 * One way to traverse from an item: upstream to what it uses
 * (`DEPENDENCIES`), or downstream to what uses it (`DEPENDENTS`).
 */
export type TraverseWay = Exclude<DependencyDirection, "BOTH">;

/**
 * The items a group step is about: the ones of one type that one item
 * revealed one way, such as the Code apps that use a model.
 */
export interface GroupTarget {
	/** The item that revealed them */
	readonly id: string;
	/** The way they lie from it */
	readonly way: TraverseWay;
	/** Their type */
	readonly family: DependencyFamily;
}

/**
 * One step of an exploration:
 * - `item`: traverses one level from one item shown, one way or both.
 * - `all`: traverses one level from every item shown, one way or both. The
 *   items it reveals are not traversed from in the same step.
 * - `show`: shows one item, such as one opened from the drawer, beside the
 *   item shown it links to that was revealed first.
 * - `group`: draws the items of one type that one item revealed one way as
 *   one card, with everything revealed through them.
 * - `ungroup`: draws the items of such a card each on its own again.
 *
 * The first three only add to what is shown, and the last two only change
 * how it is drawn, so no step takes anything shown away.
 */
export type ExplorationStep =
	| {
			readonly kind: "item";
			readonly id: string;
			readonly direction: DependencyDirection;
	  }
	| { readonly kind: "all"; readonly direction: DependencyDirection }
	| { readonly kind: "show"; readonly id: string }
	| ({ readonly kind: "group" } & GroupTarget)
	| ({ readonly kind: "ungroup" } & GroupTarget);

/** How many items one link from an item are not shown yet, each way. */
export interface HiddenNeighbors {
	/** What it uses that is not shown */
	readonly upstream: number;
	/** What uses it that is not shown */
	readonly downstream: number;
}

/**
 * What the items shown have left to reveal one level out: what one step from
 * every item would show, each way.
 */
export interface ExplorationFrontier extends HiddenNeighbors {
	/** The items not shown that are linked to an item shown either way */
	readonly both: number;
}

/**
 * Two or more items of one type that one item revealed one way: what an
 * exploration draws as one card once grouped, and can group otherwise.
 */
export interface ExplorationGroup {
	/** The id of its card on the canvas, which no catalog item has */
	readonly id: string;
	/** The items it is: their type, the item that revealed them, and the way */
	readonly target: GroupTarget;
	/** The items, in the order they were revealed */
	readonly memberIds: readonly string[];
	/**
	 * How many more items its card stands for: the ones revealed through its
	 * members, which are drawn with them
	 */
	readonly behindCount: number;
	/** Whether the exploration draws it as one card now */
	readonly isGrouped: boolean;
}

/** One step an exploration took, for its trail. */
export interface ExplorationTrailStep {
	/** The step */
	readonly step: ExplorationStep;
	/**
	 * How many items it revealed, or for a group or an ungroup how many items
	 * of the type the item had revealed that way
	 */
	readonly count: number;
}

/** An exploration replayed over the network: what it shows, where, and what is left. */
export interface DependencyExploration {
	/** The item it starts from */
	readonly rootId: string;
	/**
	 * The cards drawn, each placed for the canvas: every item shown that is
	 * not in a group, in the order they were revealed, and one card for each
	 * group, where its first item would be; with every link between two items
	 * drawn, then one link each way between a group's card and every card
	 * the items it stands for link to
	 */
	readonly graph: DependencyGraph;
	/** How many items it shows, the ones drawn in a group's card included */
	readonly itemCount: number;
	/**
	 * How many items one link from each item shown are not shown; every item
	 * shown is a key, the ones drawn in a group's card included
	 */
	readonly hidden: ReadonlyMap<string, HiddenNeighbors>;
	/** What the items shown have left to reveal, one level out */
	readonly frontier: ExplorationFrontier;
	/**
	 * The cards the last step brought: the items it revealed or drew on their
	 * own again, or the card it grouped items into; empty before the first step
	 */
	readonly revealedIds: ReadonlySet<string>;
	/**
	 * The number of the step that revealed each card drawn, counting from 1
	 * as the trail does, so a card can say which step brought it; the starting
	 * item has none. A group's card has the number of the step that revealed
	 * the first of its items.
	 */
	readonly revealedAt: ReadonlyMap<string, number>;
	/**
	 * The cards the last step brought and the items it went from, to bring
	 * into view; empty before the first step
	 */
	readonly stepIds: ReadonlySet<string>;
	/**
	 * The card to hold in place on screen while the others move: the item a
	 * step from one item went from, the item a shown item was placed beside,
	 * the item whose items a step grouped or ungrouped, or the starting item
	 * for a step from every item and before any step
	 */
	readonly anchorId: string;
	/** Every step taken, in order, with what it did */
	readonly trail: readonly ExplorationTrailStep[];
	/**
	 * Every set of items that is drawn as one card or can be, the largest
	 * first: two or more items of one type that an item drawn revealed one way
	 */
	readonly groups: readonly ExplorationGroup[];
	/** Each group drawn as one card, by its card's id */
	readonly groupCards: ReadonlyMap<string, ExplorationGroup>;
	/**
	 * The card that stands for each item not drawn on its own: a group's
	 * items, and the items revealed through them
	 */
	readonly groupOf: ReadonlyMap<string, string>;
}

/** What one step revealed, the items shown it revealed them from, and the item it went from. */
interface StepRecord {
	readonly revealed: string[];
	readonly from: Set<string>;
	anchorId: string;
	/** For a group or an ungroup, how many items it is about */
	count: number;
}

/** Where an item shown came from: the item that revealed it, and the way it lies from that item. */
interface RevealedFrom {
	/** Null for an item shown that links to nothing shown */
	readonly parentId: string | null;
	readonly way: TraverseWay;
}

/** The words for each way a step traverses, as a sentence starts. */
const DIRECTION_WORDS = {
	DEPENDENCIES: "Upstream",
	DEPENDENTS: "Downstream",
	BOTH: "Both ways",
} as const satisfies Record<DependencyDirection, string>;

/**
 * The id of the card that stands for a group's items.
 *
 * @param target - The group's items.
 * @returns The id, which starts with a word no catalog id does.
 */
export const getGroupCardId = ({ id, way, family }: GroupTarget): string =>
	`group:${way}:${family}:${id}`;

/**
 * Whether two group targets are the same items.
 *
 * @param a - One target.
 * @param b - The other.
 * @returns True when they name the same item, way and type.
 */
export const isSameGroupTarget = (a: GroupTarget, b: GroupTarget): boolean =>
	a.id === b.id && a.way === b.way && a.family === b.family;

/**
 * The distinct items one link from an item, one way; the item itself is left
 * out, since a link to itself reveals nothing.
 *
 * @param index - The network.
 * @param id - The item.
 * @param way - Upstream to what it uses, or downstream to what uses it.
 * @returns Their ids, in the order the network lists the links.
 */
const getLinkedItems = (
	index: DependencyGraphIndex,
	id: string,
	way: TraverseWay,
): string[] => {
	const links =
		way === "DEPENDENCIES"
			? index.outgoing.get(id)
			: index.incoming.get(id);
	const ids = new Set<string>();
	for (const edge of links ?? []) {
		const other = way === "DEPENDENCIES" ? edge.target : edge.source;
		if (other !== id) {
			ids.add(other);
		}
	}
	return [...ids];
};

/**
 * How many items a traversal from an item would reveal, each way: the ones
 * not shown yet when the exploration shows the item, or every one linked to
 * it otherwise, since a traversal from it then starts a new exploration.
 *
 * @param index - The network.
 * @param exploration - The exploration shown, or null outside one.
 * @param id - The item.
 * @returns The counts.
 */
export const getTraversalCounts = (
	index: DependencyGraphIndex,
	exploration: DependencyExploration | null,
	id: string,
): HiddenNeighbors =>
	exploration?.hidden.get(id) ?? {
		upstream: getLinkedItems(index, id, "DEPENDENCIES").length,
		downstream: getLinkedItems(index, id, "DEPENDENTS").length,
	};

/**
 * The ways a direction traverses, upstream first.
 *
 * @param direction - The direction.
 * @returns Its ways.
 */
const getWays = (direction: DependencyDirection): TraverseWay[] =>
	direction === "BOTH" ? ["DEPENDENCIES", "DEPENDENTS"] : [direction];

/**
 * The id of the link drawn between a group's card and an item drawn, or
 * between two groups' cards.
 *
 * @param source - The card or item that uses the other.
 * @param target - The card or item used.
 * @returns The id, which no link of the network has.
 */
export const getCardLinkId = (source: string, target: string): string =>
	`${source}|${target}|GROUP`;

/**
 * The link drawn in place of every link between a group's card and one item
 * drawn, one way. It reads as the links it stands for: automatic when every
 * one is, and in their role when they share one.
 *
 * @param source - The card or item that uses the other.
 * @param target - The card or item used.
 * @param links - The links it stands for, which has at least one.
 * @returns The link.
 */
const getCardLink = (
	source: string,
	target: string,
	links: readonly DependencyGraphEdge[],
): DependencyGraphEdge => ({
	id: getCardLinkId(source, target),
	source,
	target,
	role: links.every((edge) => edge.role === links[0].role)
		? links[0].role
		: "GROUP",
	isAutomatic: links.every((edge) => edge.isAutomatic),
	name: null,
	description: null,
	dateAdded: null,
	addedBy: null,
	addedByType: null,
	inCycle: false,
	delegatedPermission: null,
});

/**
 * Replays an exploration over the network: it starts from one item and each
 * step reveals more or changes how what is shown is drawn, never taking
 * anything shown away, so the same steps always draw the same canvas and a
 * step taken back draws the canvas before it.
 *
 * Every item shown remembers the item that revealed it, and
 * {@link getRadialLayout} draws that as rings around the starting item: what
 * the starting item uses above it, what uses it below, and each item one
 * ring further out than the item that revealed it. A traversal from every
 * item goes from the items in the order they were revealed, so an item two
 * of them link to is drawn with the one revealed first. Each card keeps the
 * number of the step that revealed it, as the trail numbers the steps.
 *
 * A group draws the items of one type that one item revealed one way as one
 * card, where they were, with everything revealed through them; they stay
 * shown, so they are still traversed from and counted, and their links to
 * the other cards are drawn from their card. An item that later joins a
 * group drawn as one card is drawn in it.
 *
 * @param index - The whole network.
 * @param rootId - The item the exploration starts from.
 * @param steps - The steps taken since, in order. A step about an item not
 *   shown, or not in the network, does nothing.
 * @returns The exploration, or null when the network has no such item.
 */
export const exploreNetwork = (
	index: DependencyGraphIndex,
	rootId: string,
	steps: readonly ExplorationStep[],
): DependencyExploration | null => {
	if (!index.nodes.has(rootId)) {
		return null;
	}
	const { nodeSize } = index.graph;
	const shown = new Set<string>([rootId]);
	const revealedFrom = new Map<string, RevealedFrom>();
	const groupedIds = new Set<string>();
	const familyRank = new Map<string, number>(
		FAMILY_ORDER.map((family, rank) => [family, rank]),
	);
	const isShown = (id: string): boolean => shown.has(id);
	const getRank = (id: string): number =>
		familyRank.get(index.families.get(id) ?? "") ?? FAMILY_ORDER.length;

	/** Shows items, by type in the legend's order and then by name. */
	const reveal = (
		ids: readonly string[],
		from: RevealedFrom,
		record: StepRecord,
	): void => {
		const sorted = ids
			.map((id) => ({
				id,
				rank: getRank(id),
				name: index.nodes.get(id)?.name ?? id,
			}))
			.sort(
				(a, b) =>
					a.rank - b.rank ||
					a.name.localeCompare(b.name) ||
					a.id.localeCompare(b.id),
			);
		for (const { id } of sorted) {
			shown.add(id);
			revealedFrom.set(id, from);
			record.revealed.push(id);
		}
	};

	/** Traverses one level from an item shown. */
	const traverse = (
		id: string,
		direction: DependencyDirection,
		record: StepRecord,
	): void => {
		for (const way of getWays(direction)) {
			const fresh = getLinkedItems(index, id, way).filter(
				(other) => !isShown(other),
			);
			if (fresh.length > 0) {
				reveal(fresh, { parentId: id, way }, record);
				record.from.add(id);
			}
		}
	};

	/**
	 * Shows one item beside the item shown it links to that was revealed
	 * first, or below everything when it links to nothing shown.
	 */
	const show = (id: string, record: StepRecord): void => {
		const users = new Set(
			(index.incoming.get(id) ?? []).map((edge) => edge.source),
		);
		const used = new Set(
			(index.outgoing.get(id) ?? []).map((edge) => edge.target),
		);
		let anchorId: string | null = null;
		for (const candidate of shown) {
			if (
				candidate !== id &&
				(users.has(candidate) || used.has(candidate))
			) {
				anchorId = candidate;
				break;
			}
		}
		reveal(
			[id],
			{
				parentId: anchorId,
				way:
					anchorId !== null && users.has(anchorId)
						? "DEPENDENCIES"
						: "DEPENDENTS",
			},
			record,
		);
		if (anchorId !== null) {
			record.from.add(anchorId);
			record.anchorId = anchorId;
		}
	};

	/** The items shown that a group target names, in the order they were revealed. */
	const getMembers = ({ id, way, family }: GroupTarget): string[] =>
		[...shown].filter((other) => {
			const from = revealedFrom.get(other);
			return (
				from?.parentId === id &&
				from.way === way &&
				index.families.get(other) === family
			);
		});

	const records: StepRecord[] = [];
	for (const step of steps) {
		const record: StepRecord = {
			revealed: [],
			from: new Set(),
			anchorId: rootId,
			count: 0,
		};
		records.push(record);
		if (step.kind === "all") {
			for (const id of [...shown]) {
				traverse(id, step.direction, record);
			}
		} else if (step.kind === "item") {
			if (isShown(step.id)) {
				record.anchorId = step.id;
				traverse(step.id, step.direction, record);
			}
		} else if (step.kind === "show") {
			if (!isShown(step.id) && index.nodes.has(step.id)) {
				show(step.id, record);
			}
		} else if (isShown(step.id)) {
			record.anchorId = step.id;
			record.count = getMembers(step).length;
			if (step.kind === "group") {
				groupedIds.add(getGroupCardId(step));
			} else {
				groupedIds.delete(getGroupCardId(step));
			}
		}
	}

	const revealedStep = new Map<string, number>();
	for (const [at, record] of records.entries()) {
		for (const id of record.revealed) {
			revealedStep.set(id, at + 1);
		}
	}

	const revealedBy = new Map<string, string[]>();
	const sets = new Map<
		string,
		{ target: GroupTarget; memberIds: string[] }
	>();
	for (const id of shown) {
		const from = revealedFrom.get(id);
		const family = index.families.get(id);
		if (!from || from.parentId === null) {
			continue;
		}
		const siblings = revealedBy.get(from.parentId);
		if (siblings) {
			siblings.push(id);
		} else {
			revealedBy.set(from.parentId, [id]);
		}
		if (!family) {
			continue;
		}
		const target = { id: from.parentId, way: from.way, family };
		const cardId = getGroupCardId(target);
		const set = sets.get(cardId);
		if (set) {
			set.memberIds.push(id);
		} else {
			sets.set(cardId, { target, memberIds: [id] });
		}
	}

	const groupOf = new Map<string, string>();
	const groups: ExplorationGroup[] = [];
	for (const [cardId, { target, memberIds }] of sets) {
		if (memberIds.length < 2 || groupOf.has(target.id)) {
			continue;
		}
		const isGrouped = groupedIds.has(cardId);
		let behindCount = 0;
		if (isGrouped) {
			const stoodFor = [...memberIds];
			for (let at = 0; at < stoodFor.length; at++) {
				groupOf.set(stoodFor[at], cardId);
				stoodFor.push(...(revealedBy.get(stoodFor[at]) ?? []));
			}
			behindCount = stoodFor.length - memberIds.length;
		}
		groups.push({ id: cardId, target, memberIds, behindCount, isGrouped });
	}
	const groupCards = new Map(
		groups
			.filter(({ isGrouped }) => isGrouped)
			.map((group) => [group.id, group]),
	);
	const toCard = (id: string): string => groupOf.get(id) ?? id;

	const layoutItems: RadialLayoutItem[] = [];
	const cardIds: string[] = [];
	const drawnGroupIds = new Set<string>();
	for (const id of shown) {
		const cardId = toCard(id);
		const group = groupCards.get(cardId);
		if (group) {
			if (!drawnGroupIds.has(cardId)) {
				drawnGroupIds.add(cardId);
				cardIds.push(cardId);
				layoutItems.push({
					id: cardId,
					parentId: group.target.id,
					side:
						group.target.way === "DEPENDENCIES"
							? "upstream"
							: "downstream",
					rank: familyRank.get(group.target.family) ?? 0,
					name: DEPENDENCY_FAMILIES[group.target.family].label,
				});
			}
			continue;
		}
		const from = revealedFrom.get(id);
		cardIds.push(id);
		layoutItems.push({
			id,
			parentId: from?.parentId ?? null,
			side: from?.way === "DEPENDENTS" ? "downstream" : "upstream",
			rank: getRank(id),
			name: index.nodes.get(id)?.name ?? id,
		});
	}
	const placed = getRadialLayout({ rootId, items: layoutItems, nodeSize });

	const nodes: DependencyGraphNode[] = [];
	const revealedAt = new Map<string, number>();
	for (const cardId of cardIds) {
		const position = placed.get(cardId) ?? { x: 0, y: 0 };
		const group = groupCards.get(cardId);
		const firstId = group ? group.memberIds[0] : cardId;
		const step = revealedStep.get(firstId);
		if (step !== undefined) {
			revealedAt.set(cardId, step);
		}
		const node = index.nodes.get(firstId);
		if (!node) {
			continue;
		}
		nodes.push(
			group
				? {
						id: cardId,
						kind: node.kind,
						type: node.type,
						subtype: null,
						name: `${group.memberIds.length.toLocaleString()} ${DEPENDENCY_FAMILIES[group.target.family].label}`,
						description: null,
						discoverable: false,
						global: false,
						dateCreated: null,
						createdBy: null,
						createdByType: null,
						missing: false,
						...position,
					}
				: { ...node, ...position },
		);
	}

	const edges: DependencyGraphEdge[] = [];
	const cardLinks = new Map<
		string,
		{ source: string; target: string; links: DependencyGraphEdge[] }
	>();
	for (const id of shown) {
		const source = toCard(id);
		for (const edge of index.outgoing.get(id) ?? []) {
			if (!isShown(edge.target)) {
				continue;
			}
			const target = toCard(edge.target);
			if (source === id && target === edge.target) {
				edges.push(edge);
			} else if (source !== target) {
				const linkId = getCardLinkId(source, target);
				const cardLink = cardLinks.get(linkId);
				if (cardLink) {
					cardLink.links.push(edge);
				} else {
					cardLinks.set(linkId, { source, target, links: [edge] });
				}
			}
		}
	}
	for (const { source, target, links } of cardLinks.values()) {
		edges.push(getCardLink(source, target, links));
	}

	const hidden = new Map<string, HiddenNeighbors>();
	const hiddenUpstream = new Set<string>();
	const hiddenDownstream = new Set<string>();
	for (const id of shown) {
		const upstream = getLinkedItems(index, id, "DEPENDENCIES").filter(
			(other) => !isShown(other),
		);
		const downstream = getLinkedItems(index, id, "DEPENDENTS").filter(
			(other) => !isShown(other),
		);
		hidden.set(id, {
			upstream: upstream.length,
			downstream: downstream.length,
		});
		for (const other of upstream) {
			hiddenUpstream.add(other);
		}
		for (const other of downstream) {
			hiddenDownstream.add(other);
		}
	}

	const lastStep = steps.at(-1);
	const last = records.at(-1);
	const brought = new Set<string>();
	const went = new Set<string>();
	if (lastStep && last) {
		for (const id of last.revealed) {
			brought.add(toCard(id));
		}
		for (const id of last.from) {
			went.add(toCard(id));
		}
		if (
			(lastStep.kind === "group" || lastStep.kind === "ungroup") &&
			isShown(lastStep.id)
		) {
			const cardId = getGroupCardId(lastStep);
			const group = groups.find(({ id }) => id === cardId);
			if (group?.isGrouped) {
				brought.add(cardId);
			} else if (group && lastStep.kind === "ungroup") {
				for (const id of group.memberIds) {
					brought.add(toCard(id));
				}
			}
			if (brought.size > 0) {
				went.add(toCard(lastStep.id));
			}
		}
	}

	return {
		rootId,
		graph: { nodes, edges, nodeSize },
		itemCount: shown.size,
		hidden,
		frontier: {
			upstream: hiddenUpstream.size,
			downstream: hiddenDownstream.size,
			both: new Set([...hiddenUpstream, ...hiddenDownstream]).size,
		},
		revealedIds: brought,
		revealedAt,
		stepIds: new Set([...brought, ...went]),
		anchorId: toCard(last?.anchorId ?? rootId),
		trail: steps.map((step, at) => ({
			step,
			count:
				step.kind === "group" || step.kind === "ungroup"
					? records[at].count
					: records[at].revealed.length,
		})),
		groups: groups.sort(
			(a, b) =>
				b.memberIds.length - a.memberIds.length ||
				(a.id < b.id ? -1 : 1),
		),
		groupCards,
		groupOf,
	};
};

/**
 * The steps after which an item is drawn on its own card: the exploration's
 * steps, with a step that shows the item when it is not shown yet, and one
 * that ungroups each group whose card it would be drawn in.
 *
 * @param index - The whole network.
 * @param rootId - The item the exploration starts from.
 * @param steps - The steps taken so far.
 * @param id - The item to draw.
 * @returns The steps, or the same steps when the item is drawn already or is
 *   not in the network.
 */
export const getStepsToDraw = (
	index: DependencyGraphIndex,
	rootId: string,
	steps: readonly ExplorationStep[],
	id: string,
): readonly ExplorationStep[] => {
	if (!index.nodes.has(id)) {
		return steps;
	}
	let next = steps;
	let exploration = exploreNetwork(index, rootId, next);
	if (exploration && !exploration.hidden.has(id)) {
		next = [...next, { kind: "show", id }];
		exploration = exploreNetwork(index, rootId, next);
	}
	while (exploration) {
		const group = exploration.groupCards.get(
			exploration.groupOf.get(id) ?? "",
		);
		if (!group) {
			break;
		}
		next = [...next, { kind: "ungroup", ...group.target }];
		exploration = exploreNetwork(index, rootId, next);
	}
	return next;
};

/**
 * The steps after which a group's items are drawn as one card, or each on
 * its own again: the exploration's steps with that step added. When the last
 * step did the opposite to the same items and taking it back draws them as
 * asked, it is taken back instead, so grouping items and ungrouping them
 * straight away leaves the steps as they were.
 *
 * @param index - The whole network.
 * @param rootId - The item the exploration starts from.
 * @param steps - The steps taken so far.
 * @param target - The group's items.
 * @param isGrouped - True to draw them as one card, false to draw each on its
 *   own.
 * @returns The steps.
 */
export const getStepsToGroup = (
	index: DependencyGraphIndex,
	rootId: string,
	steps: readonly ExplorationStep[],
	target: GroupTarget,
	isGrouped: boolean,
): readonly ExplorationStep[] => {
	const last = steps.at(-1);
	const kind = isGrouped ? "group" : "ungroup";
	const isOpposite =
		last !== undefined &&
		(last.kind === "group" || last.kind === "ungroup") &&
		last.kind !== kind &&
		isSameGroupTarget(last, target);
	if (isOpposite) {
		const before = steps.slice(0, -1);
		const wasGrouped = exploreNetwork(
			index,
			rootId,
			before,
		)?.groupCards.has(getGroupCardId(target));
		if (wasGrouped === isGrouped) {
			return before;
		}
	}
	return [...steps, { kind, ...target }];
};

/**
 * The area of what an exploration's last step brought and the items it went
 * from, where the canvas draws them, so it can be brought into view.
 *
 * @param exploration - The exploration.
 * @param drawn - The cards the canvas draws, placed: the exploration's own, or
 *   only those the filters keep.
 * @returns The area, or null when the step brought nothing that is drawn.
 */
export const getStepBounds = (
	exploration: DependencyExploration,
	drawn: DependencyGraphIndex,
): NetworkBounds | null => {
	const isRevealedDrawn = [...exploration.revealedIds].some((id) =>
		drawn.nodes.has(id),
	);
	if (!isRevealedDrawn) {
		return null;
	}
	return getNetworkBounds({
		nodes: drawn.graph.nodes.filter((node) =>
			exploration.stepIds.has(node.id),
		),
		nodeSize: drawn.graph.nodeSize,
	});
};

/**
 * Whether the canvas draws an item an exploration shows: on its own card, or
 * in the card of the group it is in.
 *
 * @param exploration - The exploration.
 * @param drawn - The cards the canvas draws.
 * @param id - The item.
 * @returns True when its card is drawn.
 */
const isItemDrawn = (
	exploration: DependencyExploration,
	drawn: DependencyGraphIndex,
	id: string,
): boolean => drawn.nodes.has(exploration.groupOf.get(id) ?? id);

/**
 * How many items of each type an exploration shows on the canvas, the ones
 * drawn in a group's card included, for the filters and the legend.
 *
 * @param index - The whole network.
 * @param exploration - The exploration.
 * @param drawn - The cards the canvas draws, placed: the exploration's own, or
 *   only those the filters keep.
 * @returns Each type's count; types with none are left out.
 */
export const countExploredFamilies = (
	index: DependencyGraphIndex,
	exploration: DependencyExploration,
	drawn: DependencyGraphIndex,
): ReadonlyMap<DependencyFamily, number> => {
	const counts = new Map<DependencyFamily, number>();
	for (const id of exploration.hidden.keys()) {
		const family = index.families.get(id);
		if (family && isItemDrawn(exploration, drawn, id)) {
			counts.set(family, (counts.get(family) ?? 0) + 1);
		}
	}
	return counts;
};

/**
 * Searches the items an exploration shows on the canvas by name and id, the
 * ones drawn in a group's card included, so an item in a group is found and
 * can be drawn on its own.
 *
 * @param index - The whole network.
 * @param exploration - The exploration.
 * @param drawn - The cards the canvas draws, placed: the exploration's own, or
 *   only those the filters keep.
 * @param query - What was typed.
 * @returns The matching items' ids, best first.
 */
export const searchExploration = (
	index: DependencyGraphIndex,
	exploration: DependencyExploration,
	drawn: DependencyGraphIndex,
	query: string,
): string[] =>
	searchNodes(index, query).filter((id) =>
		isItemDrawn(exploration, drawn, id),
	);

/**
 * The words for a group's items, as a name: how many, their type, and how
 * they lie from the item that revealed them.
 *
 * @param index - The whole network.
 * @param group - The group.
 * @returns The words, such as "48 Code Apps That Use GPT Model".
 */
export const describeGroup = (
	index: DependencyGraphIndex,
	{ target, memberIds }: Pick<ExplorationGroup, "target" | "memberIds">,
): string => {
	const items = `${memberIds.length.toLocaleString()} ${DEPENDENCY_FAMILIES[target.family].label}`;
	const name = index.nodes.get(target.id)?.name ?? target.id;
	return target.way === "DEPENDENTS"
		? `${items} That Use ${name}`
		: `${items} That ${name} Uses`;
};

/**
 * What a step of an exploration's trail did, as a sentence.
 *
 * @param index - The whole network.
 * @param trailStep - The step and its count.
 * @returns The sentence, such as "Downstream from GPT Model: 48 revealed".
 */
export const describeTrailStep = (
	index: DependencyGraphIndex,
	{ step, count }: ExplorationTrailStep,
): string => {
	const getName = (id: string): string => index.nodes.get(id)?.name ?? id;
	const revealed = `${count.toLocaleString()} revealed`;
	if (step.kind === "all") {
		return `${DIRECTION_WORDS[step.direction]} from every item: ${revealed}`;
	}
	if (step.kind === "item") {
		return `${DIRECTION_WORDS[step.direction]} from ${getName(step.id)}: ${revealed}`;
	}
	if (step.kind === "show") {
		return `Showed ${getName(step.id)}`;
	}
	const items = `${count.toLocaleString()} ${DEPENDENCY_FAMILIES[step.family].label}`;
	const relation =
		step.way === "DEPENDENTS"
			? `that use ${getName(step.id)}`
			: `that ${getName(step.id)} uses`;
	return `${step.kind === "group" ? "Grouped" : "Ungrouped"} ${items} ${relation}`;
};
