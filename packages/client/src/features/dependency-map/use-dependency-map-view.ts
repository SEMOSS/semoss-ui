import { useCallback, useMemo } from "react";
import { useSearchParams } from "react-router";
import type { DependencyDirection } from "@/api/dependency-map";
import type {
	ExplorationStep,
	GroupTarget,
	TraverseWay,
} from "./dependency-exploration";
import {
	type DependencyFamily,
	FAMILY_ORDER,
	type LinkFilter,
} from "./dependency-graph";

/** The lens picked in the toolbar. */
export type LensKind = "none" | "explore" | "access";

/** What the map shows, as kept in the address so a view can be shared. */
export interface DependencyMapViewState {
	/** The search */
	readonly query: string;
	/** The selected item, shown in the drawer */
	readonly selectedId: string;
	/** The selected link, shown in the drawer */
	readonly selectedEdgeId: string;
	/** The lens */
	readonly lens: LensKind;
	/**
	 * The item the exploration starts from; empty when there is none. It is
	 * kept while another lens shows, so the exploration comes back with Explore
	 */
	readonly exploreRootId: string;
	/** The exploration's steps since it started, in order */
	readonly steps: readonly ExplorationStep[];
	/** The User Access lens's user */
	readonly userId: string;
	/** That user's login type, since an id is unique only within one */
	readonly userType: string;
	/** Whether access gaps are drawn */
	readonly showGaps: boolean;
	/** The families shown, or null for all */
	readonly families: ReadonlySet<DependencyFamily> | null;
	/** The link filter */
	readonly links: LinkFilter;
	/**
	 * Whether the map draws only what the filters and the lens keep, laid out
	 * on its own, in place of the whole network with the rest dimmed. Kept in
	 * every view, so it is a way of looking rather than a filter
	 */
	readonly showSubsetOnly: boolean;
}

/** A change to the view; an empty or default value is left out of the address. */
export type DependencyMapViewChange = Partial<DependencyMapViewState>;

/** What {@link useDependencyMapView} returns. */
export interface UseDependencyMapViewResult {
	/** The view */
	view: DependencyMapViewState;
	/** Changes part of the view, replacing the address without a new history entry */
	setView: (change: DependencyMapViewChange) => void;
	/**
	 * Clears the search and filters, keeping the lens, the selection, and
	 * whether only the subset is shown
	 */
	clearFilters: () => void;
	/**
	 * Starts an exploration from an item, which it opens in the drawer: the
	 * item alone, or the item and its links one level out when a direction
	 * is given
	 */
	startExploring: (id: string, direction?: DependencyDirection) => void;
	/** Adds a step to the exploration */
	takeStep: (step: ExplorationStep) => void;
	/** Takes back the exploration's last step */
	undoStep: () => void;
	/**
	 * Goes back to how the exploration was after a number of its steps,
	 * taking back the ones after them
	 */
	goToStep: (stepCount: number) => void;
	/** Takes back every step, back to the item the exploration starts from */
	resetExploration: () => void;
	/** Leaves the exploration for the whole network */
	stopExploring: () => void;
}

const DIRECTIONS: readonly DependencyDirection[] = [
	"DEPENDENCIES",
	"DEPENDENTS",
	"BOTH",
];
const LENSES: readonly LensKind[] = ["none", "explore", "access"];

/** Each direction's word in a step in the address. */
const DIRECTION_WORDS = {
	DEPENDENCIES: "up",
	DEPENDENTS: "down",
	BOTH: "both",
} as const satisfies Record<DependencyDirection, string>;

/** The word of a step that shows one item. */
const SHOW_WORD = "show";

/** The words of the steps that draw items as one card, and each on its own again. */
const GROUP_WORDS = { group: "group", ungroup: "ungroup" } as const;

/** The ways a group's items lie from the item that revealed them. */
const WAYS: readonly TraverseWay[] = ["DEPENDENCIES", "DEPENDENTS"];

/** The keys of a Trace link, which an exploration reads once and then drops. */
const TRACE_KEYS = ["dir", "depth", "scope"] as const;

const pick = <T extends string>(
	value: string | null,
	options: readonly T[],
	fallback: T,
): T => options.find((option) => option === value) ?? fallback;

/**
 * Writes a step as one `step` value: a direction's word (`up`, `down` or
 * `both`) alone for every item shown, the word and an item's id for one item
 * (`down:<id>`), `show:<id>` for one item shown, and `group` or `ungroup`
 * with the way, the type and the id of the item that revealed the items
 * (`group:down:CODE:<id>`).
 *
 * @param step - The step.
 * @returns Its value.
 */
const writeStep = (step: ExplorationStep): string => {
	if (step.kind === "show") {
		return `${SHOW_WORD}:${step.id}`;
	}
	if (step.kind === "group" || step.kind === "ungroup") {
		return `${GROUP_WORDS[step.kind]}:${DIRECTION_WORDS[step.way]}:${step.family}:${step.id}`;
	}
	const word = DIRECTION_WORDS[step.direction];
	return step.kind === "all" ? word : `${word}:${step.id}`;
};

/**
 * Reads what a `group` or `ungroup` step is about: the way, the type and the
 * id of the item that revealed the items.
 *
 * @param value - What follows the step's word, such as `down:CODE:<id>`.
 * @returns The target, or null when it is not one.
 */
const readGroupTarget = (value: string): GroupTarget | null => {
	const [wayWord, familyWord] = value.split(":", 2);
	const way = WAYS.find(
		(candidate) => DIRECTION_WORDS[candidate] === wayWord,
	);
	const family = FAMILY_ORDER.find((candidate) => candidate === familyWord);
	const id = value.slice(`${wayWord}:${familyWord}:`.length);
	return way && family && id ? { id, way, family } : null;
};

/**
 * Reads one `step` value; an id may hold a colon, since it is the last part.
 *
 * @param value - The value.
 * @returns The step, or null when it is not one.
 */
const readStep = (value: string): ExplorationStep | null => {
	const colon = value.indexOf(":");
	const word = colon < 0 ? value : value.slice(0, colon);
	const id = colon < 0 ? "" : value.slice(colon + 1);
	if (word === SHOW_WORD) {
		return id ? { kind: "show", id } : null;
	}
	if (word === GROUP_WORDS.group || word === GROUP_WORDS.ungroup) {
		const target = readGroupTarget(id);
		return target ? { kind: word, ...target } : null;
	}
	const direction = DIRECTIONS.find(
		(candidate) => DIRECTION_WORDS[candidate] === word,
	);
	if (!direction) {
		return null;
	}
	if (colon < 0) {
		return { kind: "all", direction };
	}
	return id ? { kind: "item", id, direction } : null;
};

/**
 * Whether the address is a Trace link: an item in `focus`, with the `trace`
 * lens or no lens, and no steps.
 *
 * @param params - The address's search parameters.
 * @returns True for a Trace link.
 */
const isTraceLink = (params: URLSearchParams): boolean => {
	const lens = params.get("lens");
	return (
		Boolean(params.get("focus")) &&
		(lens === null || lens === "trace") &&
		!params.has("step")
	);
};

const readFamilies = (
	value: string | null,
): ReadonlySet<DependencyFamily> | null => {
	if (value === null) {
		return null;
	}
	return new Set(
		FAMILY_ORDER.filter((family) => value.split(",").includes(family)),
	);
};

/**
 * Reads the view from the address. The exploration starts from `focus`, and
 * each `step` value is one step, in order. A link to a Trace opens as an
 * exploration from its item that has traversed one level from it, in the
 * Trace's direction (`dir`), with the item open in the drawer.
 *
 * @param params - The address's search parameters.
 * @returns The view, with anything unknown at its default.
 */
export const readDependencyMapView = (
	params: URLSearchParams,
): DependencyMapViewState => {
	const focus = params.get("focus") ?? "";
	const isTrace = isTraceLink(params);
	return {
		query: params.get("q") ?? "",
		selectedId: params.get("selected") ?? (isTrace ? focus : ""),
		selectedEdgeId: params.get("link") ?? "",
		lens: isTrace ? "explore" : pick(params.get("lens"), LENSES, "none"),
		exploreRootId: focus,
		steps: isTrace
			? [
					{
						kind: "item",
						id: focus,
						direction: pick(params.get("dir"), DIRECTIONS, "BOTH"),
					},
				]
			: params.getAll("step").flatMap((value) => {
					const step = readStep(value);
					return step ? [step] : [];
				}),
		userId: params.get("user") ?? "",
		userType: params.get("userType") ?? "",
		showGaps: params.get("gaps") === "1",
		families: readFamilies(params.get("types")),
		links: params.get("links") ?? "ALL",
		showSubsetOnly: params.get("subset") === "1",
	};
};

/**
 * Writes the fields a change sets, leaving defaults out.
 *
 * @param params - The address's search parameters, changed in place.
 * @param change - The change.
 */
const writeChange = (
	params: URLSearchParams,
	change: DependencyMapViewChange,
): void => {
	const set = (key: string, value: string, isDefault: boolean): void => {
		if (isDefault) {
			params.delete(key);
		} else {
			params.set(key, value);
		}
	};
	if (change.query !== undefined) set("q", change.query, !change.query);
	if (change.selectedId !== undefined)
		set("selected", change.selectedId, !change.selectedId);
	if (change.selectedEdgeId !== undefined)
		set("link", change.selectedEdgeId, !change.selectedEdgeId);
	if (change.lens !== undefined) set("lens", change.lens, false);
	if (change.exploreRootId !== undefined)
		set("focus", change.exploreRootId, !change.exploreRootId);
	if (change.steps !== undefined) {
		params.delete("step");
		for (const step of change.steps) {
			params.append("step", writeStep(step));
		}
	}
	if (change.userId !== undefined) set("user", change.userId, !change.userId);
	if (change.userType !== undefined)
		set("userType", change.userType, !change.userType);
	if (change.showGaps !== undefined) set("gaps", "1", !change.showGaps);
	if (change.families !== undefined)
		set(
			"types",
			FAMILY_ORDER.filter((family) => change.families?.has(family)).join(
				",",
			),
			change.families === null,
		);
	if (change.links !== undefined)
		set("links", change.links, change.links === "ALL");
	if (change.showSubsetOnly !== undefined)
		set("subset", "1", !change.showSubsetOnly);
};

/**
 * Writes a change to the view into the address, leaving defaults out. A link
 * to a Trace is first written as the exploration it opens as, so the next
 * read finds the same view.
 *
 * @param params - The address's search parameters, changed in place.
 * @param change - The change.
 */
export const writeDependencyMapView = (
	params: URLSearchParams,
	change: DependencyMapViewChange,
): void => {
	if (isTraceLink(params)) {
		const opened = readDependencyMapView(params);
		writeChange(params, {
			lens: opened.lens,
			steps: opened.steps,
			selectedId: opened.selectedId,
		});
	}
	for (const key of TRACE_KEYS) {
		params.delete(key);
	}
	writeChange(params, change);
};

/**
 * The change that starts an exploration from an item and opens the item in
 * the drawer.
 *
 * @param id - The item.
 * @param direction - The way to traverse one level from it first, or none
 *   to show it alone.
 * @returns The change.
 */
export const startExploration = (
	id: string,
	direction?: DependencyDirection,
): DependencyMapViewChange => ({
	lens: "explore",
	exploreRootId: id,
	steps: direction ? [{ kind: "item", id, direction }] : [],
	selectedId: id,
	selectedEdgeId: "",
});

/**
 * The map's view, kept in the address so a view can be shared and survives a
 * reload. Changes replace the address rather than adding history. Each change
 * reads the address it replaces, so a step is added to the steps as they are
 * then.
 *
 * @returns The view and ways to change it.
 */
export const useDependencyMapView = (): UseDependencyMapViewResult => {
	const [params, setParams] = useSearchParams();
	const update = useCallback(
		(
			toChange: (
				current: DependencyMapViewState,
			) => DependencyMapViewChange,
		) => {
			setParams(
				(previous) => {
					const next = new URLSearchParams(previous);
					writeDependencyMapView(
						next,
						toChange(readDependencyMapView(previous)),
					);
					return next;
				},
				{ replace: true },
			);
		},
		[setParams],
	);
	const setView = useCallback(
		(change: DependencyMapViewChange) => update(() => change),
		[update],
	);
	const clearFilters = useCallback(
		() => setView({ query: "", families: null, links: "ALL" }),
		[setView],
	);
	const startExploring = useCallback(
		(id: string, direction?: DependencyDirection) =>
			setView(startExploration(id, direction)),
		[setView],
	);
	const takeStep = useCallback(
		(step: ExplorationStep) =>
			update((current) => ({ steps: [...current.steps, step] })),
		[update],
	);
	const undoStep = useCallback(
		() => update((current) => ({ steps: current.steps.slice(0, -1) })),
		[update],
	);
	const goToStep = useCallback(
		(stepCount: number) =>
			update((current) => ({
				steps: current.steps.slice(0, Math.max(0, stepCount)),
			})),
		[update],
	);
	const resetExploration = useCallback(
		() => setView({ steps: [] }),
		[setView],
	);
	const stopExploring = useCallback(
		() => setView({ lens: "none", exploreRootId: "", steps: [] }),
		[setView],
	);
	// one view per address, so what is derived from it is kept between renders
	const view = useMemo(() => readDependencyMapView(params), [params]);
	return {
		view,
		setView,
		clearFilters,
		startExploring,
		takeStep,
		undoStep,
		goToStep,
		resetExploration,
		stopExploring,
	};
};
