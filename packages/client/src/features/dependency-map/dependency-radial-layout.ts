/** Which way an item lies from the item that revealed it. */
export type RadialSide = "upstream" | "downstream";

/** One item of a radial layout: an item shown, and the item shown that revealed it. */
export interface RadialLayoutItem {
	/** Its id */
	readonly id: string;
	/**
	 * The item that revealed it. Null for the item in the middle, and for an
	 * item nothing shown revealed, which goes below the rings
	 */
	readonly parentId: string | null;
	/**
	 * Where it lies from the item that revealed it: what that item uses
	 * (upstream), or what uses it (downstream)
	 */
	readonly side: RadialSide;
	/** Where it sorts among the items one item revealed on one side, such as by type */
	readonly rank: number;
	/** Its name, which orders items of one rank */
	readonly name: string;
}

/** A card's top left corner. */
export interface RadialLayoutPosition {
	readonly x: number;
	readonly y: number;
}

/** What a radial layout places. */
export interface RadialLayoutInput {
	/** The item in the middle */
	readonly rootId: string;
	/** Every item shown, the middle one included, in any order */
	readonly items: readonly RadialLayoutItem[];
	/** A card's size */
	readonly nodeSize: { readonly width: number; readonly height: number };
}

/** How far apart two cards are kept, each way. */
const NODE_GAP = 24;
/** How much taller each ring is than the one inside it, from the middle. */
const RING_STEP = 180;
/** How many times wider than tall a ring is, since a card is wide. */
const RING_ASPECT = 2;
/**
 * The length of ring one card takes, measured on the ring's height: at this
 * spacing two neighbors clear each other across or down wherever they sit.
 */
const SLOT = 160;
/**
 * How much taller each row of a run of leaves is than the row inside it: at
 * this spacing a card clears the one behind it wherever on the ring they sit.
 */
const ROW_STEP = 160;
/** The fewest leaves a row of a run holds on average, so a short run never wraps. */
const MIN_LEAVES_PER_ROW = 3;
/** The most rows a run of leaves wraps into. */
const MAX_ROWS = 8;
/**
 * The least arc a run of leaves needs before it wraps to make the items fit
 * the ring: a shorter run frees too little to be worth a second row.
 */
const WRAP_WORTH = 1;
/**
 * The widest arc the leaves one item revealed fan across before they wrap,
 * past the first ring: about a third of the ring, so a busy item's leaves
 * stay on its own side of the picture.
 */
const FAN_LIMIT = 2.2;
/**
 * How far past a whole ring the items may need before a run wraps: up to
 * this, the rings grow a little instead, which keeps a single clean ring.
 */
const GROW_BEFORE_WRAPPING = 1.25;
/** How far the items of a side spread beyond the least they need, at most. */
const MAX_SPREAD = 1.5;
/** How much a ring grows each time the items still do not fit. */
const GROWTH = 1.05;
/**
 * How much of what moving the second ring out would free a ring further out
 * must free to be the one that moves: the rings inside it stay where they
 * are whenever the crowding is further out.
 */
const OUTER_RING_WORTH = 0.9;
/** How many times the layout may wrap a run or move a ring out to make the items fit the ring. */
const MAX_ROUNDS = 800;
/**
 * How many times the layout may then move a ring out to part cards that are
 * too close: a bound on how far the picture can grow.
 */
const MAX_PARTINGS = 60;
/** The gap between the rings and the items nothing revealed below them. */
const LOOSE_GAP = 120;
/** How many items a row of items nothing revealed holds at least. */
const MIN_LOOSE_COLUMNS = 4;

const SIDES = ["upstream", "downstream"] as const;

const SIDE_ORDER = { upstream: 0, downstream: 1 } as const satisfies Record<
	RadialSide,
	number
>;

const compareText = (a: string, b: string): number => {
	const lowerA = a.toLowerCase();
	const lowerB = b.toLowerCase();
	if (lowerA !== lowerB) {
		return lowerA < lowerB ? -1 : 1;
	}
	return a < b ? -1 : a > b ? 1 : 0;
};

const compareItems = (a: RadialLayoutItem, b: RadialLayoutItem): number =>
	a.rank - b.rank || compareText(a.name, b.name) || compareText(a.id, b.id);

/** An item on its ring: how many steps out, where around, and how much of the ring it needs. */
interface Placed {
	readonly item: RadialLayoutItem;
	readonly depth: number;
	/** The stretches of the next ring the items it revealed take, in order */
	readonly stretches: Stretch[];
	/** The angle it and what it revealed need, at the rings' size being tried */
	need: number;
	/** Its angle, clockwise from the top */
	angle: number;
	/** Which row of its ring it is in; 0 unless it is a leaf in a run that wraps */
	row: number;
}

/**
 * The items one item revealed that share a stretch of the ring: one item that
 * revealed others, with its own slice, or a run of leaves side by side on one
 * side of the item, which wraps into rows when the ring is too full for it.
 */
interface Stretch {
	readonly members: readonly Placed[];
	/** Whether it is a run of leaves */
	readonly isRun: boolean;
	/** How many rows the members wrap into */
	rows: number;
	/** The angle the stretch needs, at the rings' size being tried */
	need: number;
}

/** The sizes a layout is tried at. */
interface Sizes {
	/** Each ring's height at its first row, by steps out */
	readonly rings: readonly number[];
	/** The length of ring one card takes, measured on the ring's height */
	readonly slot: number;
}

/**
 * How tall a ring is at one row, from the middle.
 *
 * @param rings - Each ring's height at its first row, by steps out.
 * @param depth - How many steps out the ring is.
 * @param row - The row of the ring.
 * @returns The height; the ring is {@link RING_ASPECT} times as wide.
 */
const getRingHeight = (
	rings: readonly number[],
	depth: number,
	row: number,
): number => rings[depth] + ROW_STEP * row;

/**
 * Each ring's height from the gaps between the rings.
 *
 * @param gaps - How much taller each ring is than the one inside it.
 * @returns The heights, by steps out; the middle is 0.
 */
const getRings = (gaps: readonly number[]): number[] => {
	const rings: number[] = [];
	let height = 0;
	for (const gap of gaps) {
		height += gap;
		rings.push(height);
	}
	return rings;
};

/**
 * The height of each row a run of leaves wraps into.
 *
 * @param rings - Each ring's height at its first row, by steps out.
 * @param depth - How many steps out the run is.
 * @param rows - How many rows the run has.
 * @returns The heights, from the row closest to the middle.
 */
const getRowHeights = (
	rings: readonly number[],
	depth: number,
	rows: number,
): number[] => {
	const heights: number[] = [];
	for (let row = 0; row < rows; row++) {
		heights.push(getRingHeight(rings, depth, row));
	}
	return heights;
};

/**
 * How many leaves of a run go in each of its rows. The rows share the leaves
 * by their length, a row further out holding more, so that the fullest row
 * is as empty as it can be.
 *
 * @param count - How many leaves the run has.
 * @param heights - Each row's height.
 * @returns How many leaves each row holds.
 */
const getRowSizes = (count: number, heights: readonly number[]): number[] => {
	let total = 0;
	for (const height of heights) {
		total += height;
	}
	const sizes = heights.map((height) => Math.floor((count * height) / total));
	let left = count;
	for (const size of sizes) {
		left -= size;
	}
	for (; left > 0; left--) {
		let emptiest = 0;
		for (let row = 1; row < sizes.length; row++) {
			if (
				(sizes[row] + 1) / heights[row] <=
				(sizes[emptiest] + 1) / heights[emptiest]
			) {
				emptiest = row;
			}
		}
		sizes[emptiest]++;
	}
	return sizes;
};

/**
 * The angle a run of leaves needs: what its fullest row needs, so the cards
 * of every row are at least a slot apart.
 *
 * @param count - How many leaves the run has.
 * @param heights - Each row's height.
 * @param slot - The length of ring one card takes.
 * @returns The angle.
 */
const getRunNeed = (
	count: number,
	heights: readonly number[],
	slot: number,
): number => {
	let need = 0;
	getRowSizes(count, heights).forEach((size, row) => {
		need = Math.max(need, (size * slot) / heights[row]);
	});
	return need;
};

/**
 * Works out what an item and everything it revealed need of the ring, from
 * the leaves in. A run of leaves needs less the more rows it has, since each
 * row further out is longer.
 *
 * @param placed - The item.
 * @param sizes - The rings' heights and a card's slot.
 */
const measure = (placed: Placed, sizes: Sizes): void => {
	let need = 0;
	for (const stretch of placed.stretches) {
		if (stretch.isRun) {
			stretch.need = getRunNeed(
				stretch.members.length,
				getRowHeights(sizes.rings, placed.depth + 1, stretch.rows),
				sizes.slot,
			);
		} else {
			measure(stretch.members[0], sizes);
			stretch.need = stretch.members[0].need;
		}
		need += stretch.need;
	}
	placed.need =
		placed.depth === 0
			? need
			: Math.max(
					sizes.slot / getRingHeight(sizes.rings, placed.depth, 0),
					need,
				);
};

/**
 * Whether a run of leaves can wrap into one more row.
 *
 * @param stretch - The run, measured at these sizes.
 * @param sizes - The rings' heights and a card's slot.
 * @returns True when another row still leaves each row enough leaves, and the run then needs less of the ring.
 */
const canWrap = (
	{ isRun, members, rows, need }: Stretch,
	sizes: Sizes,
): boolean =>
	isRun &&
	rows < MAX_ROWS &&
	members.length >= (rows + 1) * MIN_LEAVES_PER_ROW &&
	getRunNeed(
		members.length,
		getRowHeights(sizes.rings, members[0].depth, rows + 1),
		sizes.slot,
	) < need;

/**
 * Where each leaf of a run goes, keeping the leaves in order around the
 * ring: each row spaces its own evenly across the run.
 *
 * @param sizes - How many leaves each row holds.
 * @returns For each leaf in order, its row and how far across the run it is, from 0 to 1.
 */
const getRowSlots = (
	sizes: readonly number[],
): { row: number; across: number }[] => {
	const slots: { row: number; across: number }[] = [];
	sizes.forEach((size, row) => {
		for (let at = 0; at < size; at++) {
			slots.push({ row, across: (at + 0.5) / size });
		}
	});
	return slots.sort((a, b) => a.across - b.across || a.row - b.row);
};

/** A card's corner and the ring it is on. */
interface RingCorner extends RadialLayoutPosition {
	readonly depth: number;
}

/** Which cards are closer than the gap. */
interface Crowding {
	/**
	 * The ring to move out for the cards of two rings that are too close: of
	 * two such cards, the ring of the one further out; of every such pair, the
	 * innermost, since moving its ring out moves every ring past it as well.
	 * Null when no cards of two rings are too close
	 */
	readonly ring: number | null;
	/** Whether two cards of one ring are too close, which more of the ring for each card fixes */
	readonly onOneRing: boolean;
}

/**
 * Finds the cards that are closer than the gap. The cards are swept left to
 * right, so each is compared only with the ones that start within a card's
 * width of it.
 *
 * @param corners - Every card's corner and ring.
 * @param width - A card's width and the gap.
 * @param height - A card's height and the gap.
 * @returns What is too close.
 */
const getCrowding = (
	corners: readonly RingCorner[],
	width: number,
	height: number,
): Crowding => {
	const sorted = [...corners].sort((a, b) => a.x - b.x);
	let ring: number | null = null;
	let onOneRing = false;
	for (let i = 0; i < sorted.length; i++) {
		for (
			let j = i + 1;
			j < sorted.length && sorted[j].x - sorted[i].x < width;
			j++
		) {
			if (Math.abs(sorted[i].y - sorted[j].y) >= height) {
				continue;
			}
			if (sorted[i].depth === sorted[j].depth) {
				onOneRing = true;
				continue;
			}
			const outer = Math.max(sorted[i].depth, sorted[j].depth);
			if (ring === null || outer < ring) {
				ring = outer;
			}
		}
	}
	return { ring, onOneRing };
};

/**
 * Lays an exploration out as rings around the item it starts from, so where
 * an item sits says how it relates to that item. The starting item is in the
 * middle, at 0,0. Each item is one ring further out than the item that
 * revealed it, inside that item's slice of the ring, so a branch grows
 * outward from what it came from. What the starting item uses fans out above
 * it and what uses it below. The items one item revealed go clockwise: by
 * side, the ones that revealed something themselves first, then by rank and
 * name, so the items that revealed nothing sit together by type.
 *
 * Every item gets the arc it and what it revealed need. A side with few
 * items spreads a little, up to its half of the ring. When the items need
 * more than the whole ring, the longest runs of items that revealed nothing,
 * such as the many apps that use one model, wrap into staggered rows of
 * their ring, each row further out holding more; past the first ring such a
 * run also wraps to stay on its own side of the picture. Then the ring that
 * is too full moves out, and the rings past it with it, until the items fit
 * and no two cards are closer than the gap: the rings inside it stay where
 * they are, and the first ring moves only when its own items do not fit, so
 * what is one link from the starting item stays beside it. Rings are wider
 * than tall, as the cards are. An item nothing shown revealed goes below the rings: with what it
 * revealed around it, on rings of its own, or in a row with the others that
 * revealed nothing. The same input in any order gives the same picture.
 *
 * @param input - The starting item, every item shown and the card size.
 * @returns Each item's top left corner.
 */
export const getRadialLayout = ({
	rootId,
	items,
	nodeSize,
}: RadialLayoutInput): ReadonlyMap<string, RadialLayoutPosition> => {
	const byId = new Map<string, RadialLayoutItem>();
	for (const item of items) {
		if (!byId.has(item.id)) {
			byId.set(item.id, item);
		}
	}
	const positions = new Map<string, RadialLayoutPosition>();
	const rootItem = byId.get(rootId);
	if (!rootItem) {
		return positions;
	}

	const childItems = new Map<string, RadialLayoutItem[]>();
	for (const item of byId.values()) {
		if (
			item.id === rootId ||
			item.parentId === null ||
			!byId.has(item.parentId)
		) {
			continue;
		}
		const list = childItems.get(item.parentId);
		if (list) {
			list.push(item);
		} else {
			childItems.set(item.parentId, [item]);
		}
	}

	const placedIds = new Set<string>();
	const onRings: Placed[] = [];
	const runs: Stretch[] = [];
	let deepest = 0;
	const compareRevealed = (
		a: RadialLayoutItem,
		b: RadialLayoutItem,
	): number =>
		SIDE_ORDER[a.side] - SIDE_ORDER[b.side] ||
		Number(childItems.has(b.id)) - Number(childItems.has(a.id)) ||
		compareItems(a, b);
	const build = (item: RadialLayoutItem, depth: number): Placed => {
		const placed: Placed = {
			item,
			depth,
			stretches: [],
			need: 0,
			angle: 0,
			row: 0,
		};
		placedIds.add(item.id);
		deepest = Math.max(deepest, depth);
		if (depth > 0) {
			onRings.push(placed);
		}
		let run: Placed[] = [];
		let runSide: RadialSide | null = null;
		const endRun = (): void => {
			if (run.length > 0) {
				const stretch = { members: run, isRun: true, rows: 1, need: 0 };
				placed.stretches.push(stretch);
				runs.push(stretch);
				run = [];
			}
		};
		const children = [...(childItems.get(item.id) ?? [])].sort(
			compareRevealed,
		);
		for (const childItem of children) {
			const child = build(childItem, depth + 1);
			if (child.stretches.length > 0 || childItem.side !== runSide) {
				endRun();
			}
			if (child.stretches.length > 0) {
				placed.stretches.push({
					members: [child],
					isRun: false,
					rows: 1,
					need: 0,
				});
				runSide = null;
			} else {
				run.push(child);
				runSide = childItem.side;
			}
		}
		endRun();
		return placed;
	};
	const root = build(rootItem, 0);

	const gaps = Array.from({ length: deepest + 1 }, (_, depth) =>
		depth === 0 ? 0 : RING_STEP,
	);
	let slot = SLOT;
	const getSizes = (): Sizes => ({ rings: getRings(gaps), slot });
	const startSizes = getSizes();
	measure(root, startSizes);
	for (const run of runs) {
		while (
			run.members[0].depth > 1 &&
			run.need > FAN_LIMIT &&
			canWrap(run, startSizes)
		) {
			run.rows++;
			run.need = getRunNeed(
				run.members.length,
				getRowHeights(startSizes.rings, run.members[0].depth, run.rows),
				slot,
			);
		}
	}

	const fullTurn = 2 * Math.PI;
	const width = nodeSize.width + NODE_GAP;
	const height = nodeSize.height + NODE_GAP;
	const getSideNeed = (side: RadialSide): number => {
		let need = 0;
		for (const stretch of root.stretches) {
			if (stretch.members[0].item.side === side) {
				need += stretch.need;
			}
		}
		return need;
	};
	const getLongestRun = (sizes: Sizes): Stretch | null => {
		let longest: Stretch | null = null;
		for (const run of runs) {
			if (
				run.need > WRAP_WORTH &&
				(!longest || run.need > longest.need) &&
				canWrap(run, sizes)
			) {
				longest = run;
			}
		}
		return longest;
	};
	const getFullRing = (totalNeed: number): number => {
		const freed = [0, 0];
		for (let depth = 2; depth <= deepest; depth++) {
			const tried = [...gaps];
			tried[depth] += RING_STEP * (GROWTH - 1);
			measure(root, { rings: getRings(tried), slot });
			freed.push(totalNeed - root.need);
		}
		if (deepest < 2 || freed[2] <= 0) {
			return 1;
		}
		for (let depth = deepest; depth > 2; depth--) {
			if (freed[depth] >= freed[2] * OUTER_RING_WORTH) {
				return depth;
			}
		}
		return 2;
	};
	const assign = (
		placed: Placed,
		rings: readonly number[],
		start: number,
		spread: number,
	): void => {
		let at = start;
		for (const stretch of placed.stretches) {
			const arc = stretch.need * spread;
			if (stretch.isRun) {
				const slots = getRowSlots(
					getRowSizes(
						stretch.members.length,
						getRowHeights(rings, placed.depth + 1, stretch.rows),
					),
				);
				stretch.members.forEach((member, index) => {
					member.angle = at + slots[index].across * arc;
					member.row = slots[index].row;
				});
			} else {
				const [member] = stretch.members;
				member.angle = at + arc / 2;
				member.row = 0;
				let inner = 0;
				for (const next of member.stretches) {
					inner += next.need;
				}
				assign(
					member,
					rings,
					member.angle - (inner * spread) / 2,
					spread,
				);
			}
			at += arc;
		}
	};

	let corners: RingCorner[] = [];
	let partings = 0;
	for (let round = 0; round <= MAX_ROUNDS; round++) {
		const sizes = getSizes();
		const { rings } = sizes;
		measure(root, sizes);
		const sideNeed = {
			upstream: getSideNeed("upstream"),
			downstream: getSideNeed("downstream"),
		};
		const totalNeed = sideNeed.upstream + sideNeed.downstream;
		if (totalNeed > fullTurn && round < MAX_ROUNDS) {
			const longest =
				totalNeed > fullTurn * GROW_BEFORE_WRAPPING
					? getLongestRun(sizes)
					: null;
			if (longest) {
				longest.rows++;
			} else {
				const full = getFullRing(totalNeed);
				const growth = Math.max(
					GROWTH,
					Math.min(totalNeed / fullTurn, GROW_BEFORE_WRAPPING),
				);
				gaps[full] += rings[full] * (growth - 1);
			}
			continue;
		}

		const wanted = { upstream: 0, downstream: 0 };
		let wantedSpread = 0;
		for (const side of SIDES) {
			wanted[side] = Math.max(
				0,
				Math.min(
					sideNeed[side] * MAX_SPREAD,
					Math.max(sideNeed[side], Math.PI),
				) - sideNeed[side],
			);
			wantedSpread += wanted[side];
		}
		const slack = Math.max(0, fullTurn - totalNeed);
		const share = wantedSpread > 0 ? Math.min(1, slack / wantedSpread) : 0;
		for (const side of SIDES) {
			if (sideNeed[side] === 0) {
				continue;
			}
			const span = sideNeed[side] + wanted[side] * share;
			const sideRoot: Placed = {
				...root,
				stretches: root.stretches.filter(
					(stretch) => stretch.members[0].item.side === side,
				),
			};
			assign(
				sideRoot,
				rings,
				(side === "upstream" ? 0 : Math.PI) - span / 2,
				span / sideNeed[side],
			);
		}

		corners = onRings.map(({ depth, angle, row }) => {
			const ring = getRingHeight(rings, depth, row);
			return {
				x: ring * RING_ASPECT * Math.sin(angle),
				y: -ring * Math.cos(angle),
				depth,
			};
		});
		if (round === MAX_ROUNDS || partings === MAX_PARTINGS) {
			break;
		}
		const crowding = getCrowding(
			[...corners, { x: 0, y: 0, depth: 0 }],
			width,
			height,
		);
		if (crowding.ring === null && !crowding.onOneRing) {
			break;
		}
		if (crowding.ring !== null) {
			gaps[crowding.ring] += rings[crowding.ring] * (GROWTH - 1);
		}
		if (crowding.onOneRing) {
			slot *= GROWTH;
		}
		partings++;
	}

	positions.set(rootId, { x: 0, y: 0 });
	let minX = 0;
	let maxX = 0;
	let maxY = 0;
	onRings.forEach(({ item }, at) => {
		const corner = {
			x: Math.round(corners[at].x),
			y: Math.round(corners[at].y),
		};
		positions.set(item.id, corner);
		minX = Math.min(minX, corner.x);
		maxX = Math.max(maxX, corner.x);
		maxY = Math.max(maxY, corner.y);
	});

	const looseRoots = [...byId.values()]
		.filter(
			(item) =>
				!placedIds.has(item.id) &&
				(item.parentId === null || !byId.has(item.parentId)),
		)
		.sort(compareItems);
	const columns = Math.max(
		MIN_LOOSE_COLUMNS,
		Math.floor((maxX - minX + width) / width),
	);
	const rowEnd = minX + columns * width;
	let top = maxY + nodeSize.height + LOOSE_GAP;
	let left = minX;
	let rowBottom = top;
	for (const looseRoot of looseRoots) {
		const members = [looseRoot];
		for (let at = 0; at < members.length; at++) {
			members.push(...(childItems.get(members[at].id) ?? []));
		}
		if (members.length === 1) {
			continue;
		}
		const tree = getRadialLayout({
			rootId: looseRoot.id,
			items: members,
			nodeSize,
		});
		let treeLeft = 0;
		let treeRight = 0;
		let treeTop = 0;
		let treeBottom = 0;
		for (const corner of tree.values()) {
			treeLeft = Math.min(treeLeft, corner.x);
			treeRight = Math.max(treeRight, corner.x);
			treeTop = Math.min(treeTop, corner.y);
			treeBottom = Math.max(treeBottom, corner.y);
		}
		if (left > minX && left + treeRight - treeLeft + width > rowEnd) {
			left = minX;
			top = rowBottom + LOOSE_GAP;
		}
		for (const [id, corner] of tree) {
			positions.set(id, {
				x: corner.x - treeLeft + left,
				y: corner.y - treeTop + top,
			});
			placedIds.add(id);
		}
		left += treeRight - treeLeft + width + LOOSE_GAP;
		rowBottom = Math.max(
			rowBottom,
			top + treeBottom - treeTop + nodeSize.height,
		);
	}
	if (rowBottom > top) {
		top = rowBottom + LOOSE_GAP;
	}

	const loose = [...byId.values()]
		.filter((item) => !placedIds.has(item.id))
		.sort(compareItems);
	loose.forEach((item, at) => {
		positions.set(item.id, {
			x: minX + (at % columns) * width,
			y: top + Math.floor(at / columns) * height,
		});
	});
	return positions;
};
