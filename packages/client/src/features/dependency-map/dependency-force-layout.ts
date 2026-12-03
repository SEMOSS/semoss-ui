import type { DependencyGraph } from "@/api/dependency-map";

/** An item to lay out: its id, and the type and name the block of unlinked items is ordered by. */
export interface ForceLayoutItem {
	/** Its id */
	readonly id: string;
	/** Its catalog type */
	readonly type: string;
	/** Its shown name */
	readonly name: string;
}

/** A link to lay out; the layout reads it both ways. */
export interface ForceLayoutLink {
	/** The item that uses the other */
	readonly source: string;
	/** The item it uses */
	readonly target: string;
}

/** Where the layout puts a card: its top left corner, in canvas units. */
export interface ForceLayoutPosition {
	/** Its left edge */
	readonly x: number;
	/** Its top edge */
	readonly y: number;
}

/** What {@link getForceLayout} lays out: some or all of a network. */
export interface ForceLayoutGraph {
	/** The items; an id listed twice is laid out once */
	readonly nodes: readonly ForceLayoutItem[];
	/** The links; a link to an item not listed, or to itself, is left out */
	readonly edges: readonly ForceLayoutLink[];
	/** The size every card is drawn at */
	readonly nodeSize: { readonly width: number; readonly height: number };
}

/** What a layout keeps from where items were drawn before. */
export interface ForceLayoutOptions {
	/**
	 * Where items were drawn before, by their top left corner. Each starts
	 * there, and an item new to the layout starts beside the items it links to
	 * that were drawn before.
	 */
	readonly previousPositions?: ReadonlyMap<string, ForceLayoutPosition>;
	/**
	 * Items drawn before that stay exactly where they were. Read only when the
	 * layout keeps its place.
	 */
	readonly pinnedIds?: ReadonlySet<string>;
	/**
	 * Whether the items drawn before keep their place: each moves only a
	 * little, its group stays where it was, and what is new is added around
	 * it; an item drawn before with no links stays where it was. Otherwise
	 * each group settles from where its items were, the groups are packed
	 * afresh, and every item with no links joins the block below.
	 */
	readonly keepsPlace?: boolean;
}

/** The space kept around a card, so a link and its arrow show between two cards. */
const NODE_GAP = 40;
/** The least space between two cards' cells once they are separated. */
const SEPARATION_MARGIN = 10;
/** The space between two groups, and above the block of unlinked items. */
const GROUP_GAP = 200;
/** Canvas units per simulation unit across: wider than down, as cards are. */
const SCALE_X = 320;
/** Canvas units per simulation unit down. */
const SCALE_Y = 160;
/** The shape the groups and the block of unlinked items are packed to: about a screen's. */
const ASPECT = 16 / 9;
/** The length a link settles at, and the distance under which two items push no harder. */
const SPRING_LENGTH = 1;
/** How hard a link pulls its ends toward its length. */
const SPRING_STRENGTH = 0.06;
/** How hard every two items push each other apart. */
const REPULSION = 0.024;
/** Scales a link's pull by an item's links: an item with few links moves more freely. */
const DEGREE_INERTIA = 0.1;
/** The furthest an item moves in one round, at full heat. */
const MAX_STEP = 1;
/** The most rounds a group laid out from nothing takes. */
const COLD_ROUNDS = 300;
/** The most rounds a group that starts from where it was drawn takes. */
const WARM_ROUNDS = 150;
/** The fewest rounds a large group takes, whatever its size. */
const MIN_ROUNDS = 30;
/** How many item pairs a group's rounds may compare in all, so large groups stay fast. */
const PAIR_BUDGET = 8_000_000;
/** A round in which no item moves further than this ends the layout. */
const SETTLED_STEP = 0.001;
/** The angle between two new items fanned out from one item, in radians. */
const FAN_STEP = 0.5;
/**
 * How near the middle of the items drawn before an item is taken to be at
 * it, so the items new beside it spread all the way round, in simulation units.
 */
const CENTERED_DISTANCE = 0.01;
/** The start of the 32-bit FNV-1a hash. */
const FNV_OFFSET = 0x811c9dc5;
/** The 32-bit FNV-1a prime. */
const FNV_PRIME = 0x01000193;

/** How a group settles: how freely the items drawn before move, and how far. */
interface Settling {
	/** How freely an item drawn before moves, against a new item's 1 */
	readonly existingHeat: number;
	/** How far an item drawn before may move each way, in simulation units, or null for any distance */
	readonly leash: number | null;
}

/** Items drawn before keep their place: they move a quarter of a link at most. */
const KEPT_SETTLING: Settling = { existingHeat: 0.1, leash: 0.25 };
/** Items drawn before start where they were and settle freely. */
const PACKED_SETTLING: Settling = { existingHeat: 0.5, leash: null };

/** Where the placed cards end: their left and right edges and their bottom. */
interface PlacedArea {
	readonly left: number;
	readonly right: number;
	readonly bottom: number;
}

const compareText = (a: string, b: string): number =>
	a < b ? -1 : a > b ? 1 : 0;

/**
 * A 32-bit FNV-1a hash of some text, continuing from a hash before it.
 *
 * @param text - The text.
 * @param start - The hash to continue from.
 * @returns The hash, from 0 to 2^32 - 1.
 */
const hashText = (text: string, start = FNV_OFFSET): number => {
	let hash = start;
	for (let at = 0; at < text.length; at++) {
		hash ^= text.charCodeAt(at);
		hash = Math.imul(hash, FNV_PRIME);
	}
	return hash >>> 0;
};

/**
 * A seed from a group's sorted ids, the same on every run.
 *
 * @param ids - The ids, sorted.
 * @returns The seed.
 */
const seedOf = (ids: readonly string[]): number => {
	let hash = FNV_OFFSET;
	for (const id of ids) {
		hash = hashText(`${id}\n`, hash);
	}
	return hash;
};

/**
 * Numbers from 0 up to 1 that are the same for the same seed (mulberry32).
 *
 * @param seed - The seed.
 * @returns The next number each call.
 */
const seededRandom = (seed: number): (() => number) => {
	let state = seed >>> 0;
	return () => {
		state = (state + 0x6d2b79f5) >>> 0;
		let mixed = state;
		mixed = Math.imul(mixed ^ (mixed >>> 15), mixed | 1);
		mixed ^= mixed + Math.imul(mixed ^ (mixed >>> 7), mixed | 61);
		return ((mixed ^ (mixed >>> 14)) >>> 0) / 4294967296;
	};
};

/**
 * Each item's links to other items, either way, each once.
 *
 * @param edges - The links.
 * @param known - The items laid out.
 * @returns The ids each item links to, sorted.
 */
const collectNeighbors = (
	edges: readonly ForceLayoutLink[],
	known: ReadonlyMap<string, ForceLayoutItem>,
): Map<string, string[]> => {
	const sets = new Map<string, Set<string>>();
	const add = (id: string, other: string): void => {
		const set = sets.get(id);
		if (set) {
			set.add(other);
		} else {
			sets.set(id, new Set([other]));
		}
	};
	for (const { source, target } of edges) {
		if (source !== target && known.has(source) && known.has(target)) {
			add(source, target);
			add(target, source);
		}
	}
	return new Map(
		[...sets].map(([id, set]) => [id, [...set].sort(compareText)]),
	);
};

/**
 * Splits the items into groups linked to each other.
 *
 * @param ids - The items, sorted.
 * @param neighbors - Each item's links.
 * @returns Each group's ids, sorted; the largest group first, and groups of
 *   one size by their first id.
 */
const findGroups = (
	ids: readonly string[],
	neighbors: ReadonlyMap<string, readonly string[]>,
): string[][] => {
	const seen = new Set<string>();
	const groups: string[][] = [];
	for (const start of ids) {
		if (seen.has(start)) {
			continue;
		}
		seen.add(start);
		const group = [start];
		for (let at = 0; at < group.length; at++) {
			for (const other of neighbors.get(group[at]) ?? []) {
				if (!seen.has(other)) {
					seen.add(other);
					group.push(other);
				}
			}
		}
		groups.push(group.sort(compareText));
	}
	return groups.sort(
		(a, b) => b.length - a.length || compareText(a[0], b[0]),
	);
};

/**
 * Lays out one group of linked items as a spring-electrical network, as the
 * backend's SpringBox does: every two items push each other apart, each link
 * pulls its ends toward a set length (harder for an item with few links), and
 * each round's moves shrink until the items settle or the rounds run out.
 * Items drawn before start where they were and move less freely; the items
 * new to the layout start a link's length from the items they link to that
 * are placed, fanned out away from the middle of the items drawn before, so a
 * picture grows outward; a group drawn nowhere before starts at random from a
 * seed of its ids. Pinned items do not move.
 *
 * @param ids - The group, sorted.
 * @param neighbors - Each item's links.
 * @param previous - Where items were drawn before.
 * @param pinned - The items that do not move.
 * @param nodeSize - The size of a card.
 * @param settling - How the items drawn before move.
 * @returns Each item's top left corner.
 */
const settleGroup = (
	ids: readonly string[],
	neighbors: ReadonlyMap<string, readonly string[]>,
	previous: ReadonlyMap<string, ForceLayoutPosition>,
	pinned: ReadonlySet<string>,
	nodeSize: ForceLayoutGraph["nodeSize"],
	settling: Settling,
): Map<string, ForceLayoutPosition> => {
	const count = ids.length;
	const halfWidth = nodeSize.width / 2;
	const halfHeight = nodeSize.height / 2;
	const indexOf = new Map(ids.map((id, at) => [id, at]));
	const links = ids.map((id) =>
		(neighbors.get(id) ?? []).flatMap((other) => {
			const at = indexOf.get(other);
			return at === undefined ? [] : [at];
		}),
	);
	const x = new Float64Array(count);
	const y = new Float64Array(count);
	const homeX = new Float64Array(count);
	const homeY = new Float64Array(count);
	const heat = new Float64Array(count);
	const hasHome = new Uint8Array(count);
	const isPlaced = new Uint8Array(count);
	const queue: number[] = [];

	ids.forEach((id, at) => {
		const before = previous.get(id);
		if (!before) {
			heat[at] = 1;
			return;
		}
		x[at] = (before.x + halfWidth) / SCALE_X;
		y[at] = (before.y + halfHeight) / SCALE_Y;
		homeX[at] = x[at];
		homeY[at] = y[at];
		hasHome[at] = 1;
		isPlaced[at] = 1;
		heat[at] = pinned.has(id) ? 0 : settling.existingHeat;
		queue.push(at);
	});

	if (queue.length > 0) {
		let centerX = 0;
		let centerY = 0;
		for (const at of queue) {
			centerX += x[at] / queue.length;
			centerY += y[at] / queue.length;
		}
		for (let head = 0; head < queue.length; head++) {
			const batch = links[queue[head]].filter((next) => !isPlaced[next]);
			const turn =
				(hashText(ids[queue[head]]) / 4294967296) * 2 * Math.PI;
			const fanStep = Math.min(FAN_STEP, (2 * Math.PI) / batch.length);
			batch.forEach((next, order) => {
				let baseX = 0;
				let baseY = 0;
				let placedLinks = 0;
				for (const near of links[next]) {
					if (isPlaced[near]) {
						baseX += x[near];
						baseY += y[near];
						placedLinks += 1;
					}
				}
				baseX /= placedLinks;
				baseY /= placedLinks;
				const awayX = baseX - centerX;
				const awayY = baseY - centerY;
				const angle =
					Math.sqrt(awayX * awayX + awayY * awayY) > CENTERED_DISTANCE
						? Math.atan2(awayY, awayX) +
							(order - (batch.length - 1) / 2) * fanStep
						: turn + (order / batch.length) * 2 * Math.PI;
				x[next] = baseX + SPRING_LENGTH * Math.cos(angle);
				y[next] = baseY + SPRING_LENGTH * Math.sin(angle);
				isPlaced[next] = 1;
				queue.push(next);
			});
		}
	} else {
		const random = seededRandom(seedOf(ids));
		const spread = Math.max(1, Math.sqrt(count) / 2);
		for (let at = 0; at < count; at++) {
			x[at] = (random() * 2 - 1) * spread;
			y[at] = (random() * 2 - 1) * spread;
		}
	}

	const pairs = Math.max(1, (count * (count - 1)) / 2);
	const rounds = Math.min(
		hasHome.includes(1) ? WARM_ROUNDS : COLD_ROUNDS,
		Math.max(MIN_ROUNDS, Math.floor(PAIR_BUDGET / pairs)),
	);
	const pushX = new Float64Array(count);
	const pushY = new Float64Array(count);
	for (let round = 0; round < rounds; round++) {
		pushX.fill(0);
		pushY.fill(0);
		for (let first = 0; first < count; first++) {
			for (let second = first + 1; second < count; second++) {
				let dx = x[second] - x[first];
				let dy = y[second] - y[first];
				let length = Math.sqrt(dx * dx + dy * dy);
				if (length === 0) {
					dx = 1;
					dy = 0;
					length = 1;
				}
				const reach = Math.max(length, SPRING_LENGTH);
				const force = REPULSION / (reach * reach) / length;
				pushX[first] -= dx * force;
				pushY[first] -= dy * force;
				pushX[second] += dx * force;
				pushY[second] += dy * force;
			}
		}
		for (let at = 0; at < count; at++) {
			const linked = links[at];
			const inertia = 1 / (linked.length * DEGREE_INERTIA);
			for (const other of linked) {
				const dx = x[other] - x[at];
				const dy = y[other] - y[at];
				const length = Math.sqrt(dx * dx + dy * dy);
				if (length > 0) {
					const force =
						(SPRING_STRENGTH * (length - SPRING_LENGTH) * inertia) /
						length;
					pushX[at] += dx * force;
					pushY[at] += dy * force;
				}
			}
		}
		const cooling = 1 - round / rounds;
		let largest = 0;
		for (let at = 0; at < count; at++) {
			const scale = heat[at] * cooling;
			if (scale === 0) {
				continue;
			}
			let stepX = pushX[at] * scale;
			let stepY = pushY[at] * scale;
			const length = Math.sqrt(stepX * stepX + stepY * stepY);
			const limit = MAX_STEP * scale;
			if (length > limit) {
				stepX *= limit / length;
				stepY *= limit / length;
			}
			x[at] += stepX;
			y[at] += stepY;
			if (hasHome[at] && settling.leash !== null) {
				x[at] = Math.min(
					Math.max(x[at], homeX[at] - settling.leash),
					homeX[at] + settling.leash,
				);
				y[at] = Math.min(
					Math.max(y[at], homeY[at] - settling.leash),
					homeY[at] + settling.leash,
				);
			}
			largest = Math.max(largest, Math.min(length, limit));
		}
		if (largest < SETTLED_STEP) {
			break;
		}
	}

	const placed = new Map<string, ForceLayoutPosition>();
	ids.forEach((id, at) => {
		const before = previous.get(id);
		placed.set(
			id,
			before && pinned.has(id)
				? before
				: {
						x: x[at] * SCALE_X - halfWidth,
						y: y[at] * SCALE_Y - halfHeight,
					},
		);
	});
	return placed;
};

/**
 * Some items in order from the top: by top edge, then left edge, then id.
 *
 * @param ids - The items.
 * @param positions - Where each is.
 * @returns The ids in that order.
 */
const fromTheTop = (
	ids: readonly string[],
	positions: ReadonlyMap<string, ForceLayoutPosition>,
): string[] =>
	[...ids].sort((a, b) => {
		const first = positions.get(a) ?? { x: 0, y: 0 };
		const second = positions.get(b) ?? { x: 0, y: 0 };
		return first.y - second.y || first.x - second.x || compareText(a, b);
	});

/**
 * Moves cards apart so no two cells overlap, in one pass, as the backend
 * does: each card in turn keeps its left edge and goes at the height nearest
 * its own, up or down, where its cell clears the cells already placed that
 * share its columns; a tie goes down. Going up as well as down keeps an item
 * added to a crowded picture beside what it links to. Fixed cards are placed
 * first and never move.
 *
 * @param order - The cards in the order they are placed.
 * @param positions - Each card's top left corner; changed in place.
 * @param fixed - The cards that do not move.
 * @param cellWidth - A card's width with the gap beside it.
 * @param cellHeight - A card's height with the gap below it.
 */
const separateCards = (
	order: readonly string[],
	positions: Map<string, ForceLayoutPosition>,
	fixed: ReadonlySet<string>,
	cellWidth: number,
	cellHeight: number,
): void => {
	const span = cellWidth + SEPARATION_MARGIN;
	const reach = cellHeight + SEPARATION_MARGIN;
	const placed: ForceLayoutPosition[] = [];
	const findFreeTop = (card: ForceLayoutPosition): number => {
		let start = 0;
		let end = Number.NEGATIVE_INFINITY;
		for (const other of placed) {
			if (other.x >= card.x + span || card.x >= other.x + span) {
				continue;
			}
			const from = other.y - reach;
			const to = other.y + reach;
			if (from < end) {
				end = Math.max(end, to);
			} else if ((start < card.y && card.y < end) || from >= card.y) {
				break;
			} else {
				start = from;
				end = to;
			}
		}
		if (start < card.y && card.y < end) {
			return card.y - start < end - card.y ? start : end;
		}
		return card.y;
	};
	const insert = (cell: ForceLayoutPosition): void => {
		let low = 0;
		let high = placed.length;
		while (low < high) {
			const middle = (low + high) >>> 1;
			if (placed[middle].y <= cell.y) {
				low = middle + 1;
			} else {
				high = middle;
			}
		}
		placed.splice(low, 0, cell);
	};
	for (const id of order) {
		const position = positions.get(id);
		if (position && fixed.has(id)) {
			insert(position);
		}
	}
	for (const id of order) {
		const position = positions.get(id);
		if (!position || fixed.has(id)) {
			continue;
		}
		const moved = { x: position.x, y: findFreeTop(position) };
		positions.set(id, moved);
		insert(moved);
	}
};

/**
 * Moves a group so its top left card is at 0, 0.
 *
 * @param positions - Each card's top left corner.
 * @returns The same cards moved.
 */
const moveToOrigin = (
	positions: ReadonlyMap<string, ForceLayoutPosition>,
): Map<string, ForceLayoutPosition> => {
	let left = Number.POSITIVE_INFINITY;
	let top = Number.POSITIVE_INFINITY;
	for (const { x, y } of positions.values()) {
		left = Math.min(left, x);
		top = Math.min(top, y);
	}
	return new Map(
		[...positions].map(([id, { x, y }]) => [
			id,
			{ x: x - left, y: y - top },
		]),
	);
};

/**
 * The area some cards cover.
 *
 * @param positions - Each card's top left corner.
 * @param nodeSize - The size of a card.
 * @returns Their left and right edges and their bottom, or null for no cards.
 */
const measureArea = (
	positions: ReadonlyMap<string, ForceLayoutPosition>,
	nodeSize: ForceLayoutGraph["nodeSize"],
): PlacedArea | null => {
	if (positions.size === 0) {
		return null;
	}
	let left = Number.POSITIVE_INFINITY;
	let right = Number.NEGATIVE_INFINITY;
	let bottom = Number.NEGATIVE_INFINITY;
	for (const { x, y } of positions.values()) {
		left = Math.min(left, x);
		right = Math.max(right, x + nodeSize.width);
		bottom = Math.max(bottom, y + nodeSize.height);
	}
	return { left, right, bottom };
};

/**
 * Shelf packs groups in order, as the backend does: left to right on a
 * shelf, and a new shelf below when the next group would pass a width that
 * makes the whole about 16:9.
 *
 * @param groups - Each group's cards, from 0, 0, largest group first.
 * @param left - Where the shelves start across.
 * @param top - Where the first shelf starts down.
 * @param positions - Receives each card's top left corner.
 * @param nodeSize - The size of a card.
 * @returns The area the packed groups cover.
 */
const packGroups = (
	groups: readonly ReadonlyMap<string, ForceLayoutPosition>[],
	left: number,
	top: number,
	positions: Map<string, ForceLayoutPosition>,
	nodeSize: ForceLayoutGraph["nodeSize"],
): PlacedArea => {
	const sizes = groups.map((group) => {
		const area = measureArea(group, nodeSize);
		return { width: area?.right ?? 0, height: area?.bottom ?? 0 };
	});
	let widest = 0;
	let totalArea = 0;
	for (const { width, height } of sizes) {
		widest = Math.max(widest, width);
		totalArea += (width + GROUP_GAP) * (height + GROUP_GAP);
	}
	const targetWidth = Math.max(widest, Math.sqrt(totalArea * ASPECT));
	let shelfX = 0;
	let shelfY = 0;
	let shelfHeight = 0;
	let packedWidth = 0;
	groups.forEach((group, at) => {
		const { width, height } = sizes[at];
		if (shelfX > 0 && shelfX + width > targetWidth) {
			shelfY += shelfHeight + GROUP_GAP;
			shelfX = 0;
			shelfHeight = 0;
		}
		for (const [id, { x, y }] of group) {
			positions.set(id, { x: left + shelfX + x, y: top + shelfY + y });
		}
		packedWidth = Math.max(packedWidth, shelfX + width);
		shelfX += width + GROUP_GAP;
		shelfHeight = Math.max(shelfHeight, height);
	});
	return {
		left,
		right: left + packedWidth,
		bottom: top + shelfY + shelfHeight,
	};
};

/**
 * Places the items without a link as one block of rows, as the backend does:
 * ordered by type, then name ignoring case, then id, each type starting a row
 * of its own. The block is below what is placed and as wide as it, or about
 * 16:9 at 0, 0 when nothing else is placed.
 *
 * @param items - The items without a link.
 * @param above - The area placed above the block, or null.
 * @param positions - Receives each item's top left corner.
 * @param cellWidth - A card's width with the gap beside it.
 * @param cellHeight - A card's height with the gap below it.
 */
const placeUnlinked = (
	items: readonly ForceLayoutItem[],
	above: PlacedArea | null,
	positions: Map<string, ForceLayoutPosition>,
	cellWidth: number,
	cellHeight: number,
): void => {
	if (items.length === 0) {
		return;
	}
	const sorted = [...items].sort(
		(a, b) =>
			compareText(a.type, b.type) ||
			compareText(a.name.toLowerCase(), b.name.toLowerCase()) ||
			compareText(a.id, b.id),
	);
	const blockWidth = above
		? Math.max(above.right - above.left, cellWidth)
		: Math.sqrt(items.length * cellWidth * cellHeight * ASPECT);
	const perRow = Math.max(1, Math.floor((blockWidth + NODE_GAP) / cellWidth));
	const left = above?.left ?? 0;
	const top = above ? above.bottom + GROUP_GAP : 0;
	let row = 0;
	let column = 0;
	let type: string | null = null;
	for (const item of sorted) {
		if (type !== null && (column >= perRow || item.type !== type)) {
			row += 1;
			column = 0;
		}
		type = item.type;
		positions.set(item.id, {
			x: left + column * cellWidth,
			y: top + row * cellHeight,
		});
		column += 1;
	}
};

/**
 * Lays out some or all of a dependency network as a network, the way the
 * backend lays out the whole one, so a part of it looks like a piece of the
 * whole: each group of linked items settles as springs that pull linked items
 * together while every item pushes the others away, scaled wider than tall
 * and with the cards moved apart so none overlap. The groups are packed about
 * a screen's shape, largest first, and the items with no links are a block
 * below, a row per type. Laid out from where items were drawn before, the
 * picture keeps its shape; with `keepsPlace` it keeps its place too: the
 * items drawn before move a little at most, what is new settles freely
 * around them, and only new groups and new items with no links go below. The
 * same input in any order gives the same picture. Takes about the square of a
 * group's size times a few hundred rounds, kept within a budget for large
 * groups.
 *
 * @param graph - The items, their links, and the size of a card.
 * @param options - Where items were drawn before, and what stays put.
 * @returns Each item's top left corner.
 */
export const getForceLayout = (
	graph: ForceLayoutGraph,
	options: ForceLayoutOptions = {},
): ReadonlyMap<string, ForceLayoutPosition> => {
	const { nodeSize } = graph;
	const cellWidth = nodeSize.width + NODE_GAP;
	const cellHeight = nodeSize.height + NODE_GAP;
	const previous =
		options.previousPositions ?? new Map<string, ForceLayoutPosition>();
	const keepsPlace = options.keepsPlace === true;
	const items = new Map<string, ForceLayoutItem>();
	for (const node of graph.nodes) {
		if (!items.has(node.id)) {
			items.set(node.id, node);
		}
	}
	const pinned = new Set(
		keepsPlace
			? [...(options.pinnedIds ?? [])].filter(
					(id) => items.has(id) && previous.has(id),
				)
			: [],
	);
	const neighbors = collectNeighbors(graph.edges, items);
	const positions = new Map<string, ForceLayoutPosition>();
	const kept: string[] = [];
	const packed: Map<string, ForceLayoutPosition>[] = [];
	const unlinked: ForceLayoutItem[] = [];

	for (const group of findGroups(
		[...items.keys()].sort(compareText),
		neighbors,
	)) {
		if (group.length === 1) {
			const [id] = group;
			const before = previous.get(id);
			const item = items.get(id);
			if (before && keepsPlace) {
				positions.set(id, before);
				kept.push(id);
			} else if (item) {
				unlinked.push(item);
			}
			continue;
		}
		const isKept = keepsPlace && group.some((id) => previous.has(id));
		const settled = settleGroup(
			group,
			neighbors,
			previous,
			pinned,
			nodeSize,
			isKept ? KEPT_SETTLING : PACKED_SETTLING,
		);
		if (isKept) {
			for (const [id, position] of settled) {
				positions.set(id, position);
				kept.push(id);
			}
		} else {
			separateCards(
				fromTheTop(group, settled),
				settled,
				new Set(),
				cellWidth,
				cellHeight,
			);
			packed.push(moveToOrigin(settled));
		}
	}

	if (kept.length > 0) {
		separateCards(
			[
				...fromTheTop(
					kept.filter((id) => previous.has(id)),
					positions,
				),
				...fromTheTop(
					kept.filter((id) => !previous.has(id)),
					positions,
				),
			],
			positions,
			pinned,
			cellWidth,
			cellHeight,
		);
	}
	let area = measureArea(positions, nodeSize);
	if (packed.length > 0) {
		const packedArea = packGroups(
			packed,
			area?.left ?? 0,
			area ? area.bottom + GROUP_GAP : 0,
			positions,
			nodeSize,
		);
		area = area
			? {
					left: area.left,
					right: Math.max(area.right, packedArea.right),
					bottom: packedArea.bottom,
				}
			: packedArea;
	}
	placeUnlinked(unlinked, area, positions, cellWidth, cellHeight);
	return positions;
};

/**
 * A network with every item placed by {@link getForceLayout}.
 *
 * @param graph - The network.
 * @param options - Where items were drawn before, and what stays put.
 * @returns The same network, its items placed.
 */
export const applyForceLayout = (
	graph: DependencyGraph,
	options?: ForceLayoutOptions,
): DependencyGraph => {
	const positions = getForceLayout(graph, options);
	return {
		...graph,
		nodes: graph.nodes.map((node) => {
			const position = positions.get(node.id);
			return position ? { ...node, x: position.x, y: position.y } : node;
		}),
	};
};
