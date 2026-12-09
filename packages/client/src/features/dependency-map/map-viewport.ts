import {
	type DependencyGraphIndex,
	NETWORK_FIT_MAX_ZOOM,
	NETWORK_FIT_PADDING,
	type NetworkBounds,
} from "./dependency-graph";

/**
 * The furthest out a step zooms to bring what it revealed into view, so the
 * names on the cards stay readable; a view already further out keeps its
 * zoom.
 */
export const STEP_MIN_ZOOM = 0.5;

/** A point on the canvas, in canvas units. */
export interface CanvasPoint {
	/** Across */
	readonly x: number;
	/** Down */
	readonly y: number;
}

/** Where the item held in place was drawn before a change and where it is drawn after. */
export interface AnchorMove {
	/** Its center before */
	readonly before: CanvasPoint;
	/** Its center after */
	readonly after: CanvasPoint;
}

/** Where a canvas looks: its pan, in screen pixels, and its zoom, as React Flow keeps them. */
export interface CanvasViewport {
	/** How far the canvas is panned across */
	readonly x: number;
	/** How far the canvas is panned down */
	readonly y: number;
	/** Its zoom */
	readonly zoom: number;
}

/** A canvas's size on screen, in pixels. */
export interface CanvasSize {
	/** Its width */
	readonly width: number;
	/** Its height */
	readonly height: number;
}

/**
 * The view that centers an area at the closest zoom that fits it, with
 * {@link NETWORK_FIT_PADDING} around it as React Flow's own fit leaves, kept
 * between two zooms.
 *
 * @param area - The area, in canvas units.
 * @param canvas - The canvas's size.
 * @param minZoom - The furthest out it may zoom.
 * @param maxZoom - The closest in it may zoom.
 * @returns The view.
 */
export const getViewportForArea = (
	area: NetworkBounds,
	canvas: CanvasSize,
	minZoom: number,
	maxZoom: number,
): CanvasViewport => {
	const padded = 1 + NETWORK_FIT_PADDING;
	const fit = Math.min(
		canvas.width / (area.width * padded),
		canvas.height / (area.height * padded),
	);
	const zoom = Math.min(Math.max(fit, minZoom), maxZoom);
	return {
		x: canvas.width / 2 - (area.x + area.width / 2) * zoom,
		y: canvas.height / 2 - (area.y + area.height / 2) * zoom,
		zoom,
	};
};

/**
 * The part of the canvas on screen, in canvas units.
 *
 * @param viewport - Where the canvas looks.
 * @param canvas - Its size.
 * @returns The area on screen.
 */
const getVisibleArea = (
	viewport: CanvasViewport,
	canvas: CanvasSize,
): NetworkBounds => ({
	x: -viewport.x / viewport.zoom,
	y: -viewport.y / viewport.zoom,
	width: canvas.width / viewport.zoom,
	height: canvas.height / viewport.zoom,
});

/**
 * Whether all of an area is on screen.
 *
 * @param area - The area, in canvas units.
 * @param viewport - Where the canvas looks.
 * @param canvas - Its size.
 * @returns True when nothing of it is off screen.
 */
export const isAreaInView = (
	area: NetworkBounds,
	viewport: CanvasViewport,
	canvas: CanvasSize,
): boolean => {
	const visible = getVisibleArea(viewport, canvas);
	return (
		area.x >= visible.x &&
		area.y >= visible.y &&
		area.x + area.width <= visible.x + visible.width &&
		area.y + area.height <= visible.y + visible.height
	);
};

/**
 * Whether any of an area is on screen.
 *
 * @param area - The area, in canvas units.
 * @param viewport - Where the canvas looks.
 * @param canvas - Its size.
 * @returns True when some of it is on screen.
 */
export const isAreaPartlyInView = (
	area: NetworkBounds,
	viewport: CanvasViewport,
	canvas: CanvasSize,
): boolean => {
	const visible = getVisibleArea(viewport, canvas);
	return (
		area.x < visible.x + visible.width &&
		area.x + area.width > visible.x &&
		area.y < visible.y + visible.height &&
		area.y + area.height > visible.y
	);
};

/** What changed in what the admin Ontology's canvas draws. */
export type DrawnChange =
	/**
	 * Other items: the whole network, another exploration, or another subset
	 * of either
	 */
	| "layout"
	/** An exploration took a step */
	| "step-taken"
	/** An exploration took a step back, or started over */
	| "step-undone";

/** What a canvas draws, as far as where it looks goes. */
export interface DrawnState {
	/**
	 * Names what is drawn: the whole network, or an exploration by the item it
	 * starts from
	 */
	readonly layoutKey: string;
	/** How many steps the exploration drawn has taken; 0 outside one */
	readonly stepCount: number;
	/** The items and links drawn */
	readonly network: Pick<DependencyGraphIndex, "nodes" | "edges">;
}

/**
 * Whether two networks draw the same items and links.
 *
 * @param a - One network.
 * @param b - The other.
 * @returns True when every item and link of each is in the other.
 */
const drawsSameItems = (
	a: DrawnState["network"],
	b: DrawnState["network"],
): boolean => {
	if (a === b) {
		return true;
	}
	if (a.nodes.size !== b.nodes.size || a.edges.size !== b.edges.size) {
		return false;
	}
	for (const id of a.nodes.keys()) {
		if (!b.nodes.has(id)) {
			return false;
		}
	}
	for (const id of a.edges.keys()) {
		if (!b.edges.has(id)) {
			return false;
		}
	}
	return true;
};

/**
 * What changed between what the canvas last followed and what it draws now.
 * A step counts first, so a step keeps its follow even when it also changes
 * whether only a subset is drawn. Without a step, other items drawn, such as
 * the subset toggled or its filters or picked user changed, count as another
 * layout.
 *
 * @param followed - What it last followed.
 * @param drawn - What it draws now.
 * @returns The change, or null when nothing it follows changed.
 */
export const getDrawnChange = (
	followed: DrawnState,
	drawn: DrawnState,
): DrawnChange | null => {
	if (followed.layoutKey !== drawn.layoutKey) {
		return "layout";
	}
	if (drawn.stepCount > followed.stepCount) {
		return "step-taken";
	}
	if (drawn.stepCount < followed.stepCount) {
		return "step-undone";
	}
	return drawsSameItems(followed.network, drawn.network) ? null : "layout";
};

/**
 * The center of the first of some items drawn both before and after a
 * change, where it was and where it is.
 *
 * @param before - Where each item was drawn, by its top left corner.
 * @param after - Where each item is drawn now.
 * @param candidates - The items to hold in place, first choice first; null
 *   is skipped.
 * @param nodeSize - The size every card is drawn at.
 * @returns The first such item's move, or null when none is drawn both times.
 */
export const findAnchorMove = (
	before: ReadonlyMap<string, CanvasPoint>,
	after: ReadonlyMap<string, CanvasPoint>,
	candidates: readonly (string | null)[],
	nodeSize: { readonly width: number; readonly height: number },
): AnchorMove | null => {
	const center = (point: CanvasPoint): CanvasPoint => ({
		x: point.x + nodeSize.width / 2,
		y: point.y + nodeSize.height / 2,
	});
	for (const id of candidates) {
		const from = id === null ? undefined : before.get(id);
		const to = id === null ? undefined : after.get(id);
		if (from && to) {
			return { before: center(from), after: center(to) };
		}
	}
	return null;
};

/**
 * The view panned so an item that moved stays where it was on screen.
 *
 * @param viewport - Where the canvas looks.
 * @param anchor - How the item moved, or null to stay.
 * @returns The view.
 */
const holdInPlace = (
	viewport: CanvasViewport,
	anchor: AnchorMove | null,
): CanvasViewport =>
	anchor
		? {
				x:
					viewport.x -
					(anchor.after.x - anchor.before.x) * viewport.zoom,
				y:
					viewport.y -
					(anchor.after.y - anchor.before.y) * viewport.zoom,
				zoom: viewport.zoom,
			}
		: viewport;

/**
 * The pan along one axis that moves the view the least to show a stretch of
 * the canvas: none when it is all on screen already, or else all of it with
 * half of {@link NETWORK_FIT_PADDING} on each side when it fits, or as much
 * of it as fills the view when it does not.
 *
 * @param start - Where the stretch starts, in canvas units.
 * @param length - How long it is.
 * @param pan - The pan now, in screen pixels.
 * @param screenLength - How long the canvas is on screen.
 * @param zoom - The zoom.
 * @returns The pan.
 */
const panToShow = (
	start: number,
	length: number,
	pan: number,
	screenLength: number,
	zoom: number,
): number => {
	const visibleLength = screenLength / zoom;
	const visibleStart = -pan / zoom;
	if (
		start >= visibleStart &&
		start + length <= visibleStart + visibleLength
	) {
		return pan;
	}
	const margin = (visibleLength * NETWORK_FIT_PADDING) / 2;
	const showsStart = start - margin;
	const showsEnd = start + length + margin - visibleLength;
	const nearest = Math.min(
		Math.max(visibleStart, Math.min(showsStart, showsEnd)),
		Math.max(showsStart, showsEnd),
	);
	return pan - (nearest - visibleStart) * zoom;
};

/**
 * The view that brings an area into view calmly: it zooms out only as far as
 * the area needs, never past {@link STEP_MIN_ZOOM} (or the user's zoom when
 * already further out) and never in, around the item held in place, then
 * pans the least that shows the area, or as much of it as fills the view.
 *
 * @param area - The area, in canvas units.
 * @param viewport - Where the canvas looks.
 * @param canvas - Its size.
 * @param minZoom - The furthest out the canvas zooms.
 * @param pivot - The center of the item held in place, or null to zoom around
 *   the canvas's center.
 * @returns The view.
 */
const bringAreaIntoView = (
	area: NetworkBounds,
	viewport: CanvasViewport,
	canvas: CanvasSize,
	minZoom: number,
	pivot: CanvasPoint | null,
): CanvasViewport => {
	const padded = 1 + NETWORK_FIT_PADDING;
	const fit = Math.min(
		canvas.width / (area.width * padded),
		canvas.height / (area.height * padded),
	);
	const floor = Math.max(minZoom, Math.min(viewport.zoom, STEP_MIN_ZOOM));
	const zoom = Math.min(viewport.zoom, Math.max(fit, floor));
	let { x, y } = viewport;
	if (zoom !== viewport.zoom) {
		const focus = pivot ?? {
			x: (canvas.width / 2 - viewport.x) / viewport.zoom,
			y: (canvas.height / 2 - viewport.y) / viewport.zoom,
		};
		x = viewport.x + focus.x * (viewport.zoom - zoom);
		y = viewport.y + focus.y * (viewport.zoom - zoom);
	}
	return {
		x: panToShow(area.x, area.width, x, canvas.width, zoom),
		y: panToShow(area.y, area.height, y, canvas.height, zoom),
		zoom,
	};
};

const isSameViewport = (a: CanvasViewport, b: CanvasViewport): boolean =>
	a.x === b.x && a.y === b.y && a.zoom === b.zoom;

/** What {@link getViewportToFollow} weighs. */
export interface FollowInput {
	/** What changed */
	readonly change: DrawnChange;
	/** Where the canvas looks now */
	readonly viewport: CanvasViewport;
	/** The canvas's size */
	readonly canvas: CanvasSize;
	/** The furthest out the canvas zooms */
	readonly minZoom: number;
	/** The area every item drawn covers */
	readonly bounds: NetworkBounds;
	/** What the last step revealed and the items it went from; null when it revealed nothing */
	readonly revealedBounds: NetworkBounds | null;
	/**
	 * How the item held in place moved: after a step, the item it went from
	 * (the starting item for a step from every item); after a step taken back,
	 * the item that step went from. Null when it is not drawn both times
	 */
	readonly anchor: AnchorMove | null;
}

/**
 * Where the canvas looks after what it draws changed, so the user is never
 * left looking at nothing and the view never jumps without need:
 * - other items: they are fitted, zooming in no closer than
 *   {@link NETWORK_FIT_MAX_ZOOM}, since each set has its own places.
 * - a step taken: the view first pans with the item the step went from, so
 *   it stays where it was on screen while the others move. When any of what
 *   the step revealed, with the items it went from, is then off screen, the
 *   view zooms out only as far as it needs (never past
 *   {@link STEP_MIN_ZOOM}, never closer in) and pans the least that shows
 *   it, or as much of it as fills the view.
 * - a step taken back: the view pans with the item that step went from, and
 *   stays unless nothing drawn is left on screen, when the network is
 *   brought back at the user's zoom or further out.
 *
 * @param input - What changed and where the canvas looks.
 * @returns The view to move to, or null to stay.
 */
export const getViewportToFollow = ({
	change,
	viewport,
	canvas,
	minZoom,
	bounds,
	revealedBounds,
	anchor,
}: FollowInput): CanvasViewport | null => {
	if (change === "layout") {
		return getViewportForArea(
			bounds,
			canvas,
			minZoom,
			NETWORK_FIT_MAX_ZOOM,
		);
	}
	const held = holdInPlace(viewport, anchor);
	if (change === "step-taken") {
		if (revealedBounds && !isAreaInView(revealedBounds, held, canvas)) {
			return bringAreaIntoView(
				revealedBounds,
				held,
				canvas,
				minZoom,
				anchor?.after ?? null,
			);
		}
		return isSameViewport(held, viewport) ? null : held;
	}
	if (!isAreaPartlyInView(bounds, held, canvas)) {
		return getViewportForArea(bounds, canvas, minZoom, viewport.zoom);
	}
	return isSameViewport(held, viewport) ? null : held;
};
