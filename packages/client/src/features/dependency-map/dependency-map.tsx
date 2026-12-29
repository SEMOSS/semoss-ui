import { Panel, type ReactFlowInstance } from "@xyflow/react";
import { Eye, FilterX, RefreshCcwDot, RefreshCw, Workflow } from "lucide-react";
import {
	type KeyboardEvent,
	type ReactNode,
	useCallback,
	useMemo,
	useRef,
	useState,
} from "react";
import { Alert, AlertDescription, AlertTitle } from "@semoss/ui/alert";
import { Button } from "@semoss/ui/button";
import { useIsMobile } from "@semoss/ui/hooks/use-mobile";
import { Skeleton } from "@semoss/ui/skeleton";
import { Muted, P } from "@semoss/ui/typography";
import { cn } from "@semoss/ui/utils";
import type { DependencyDirection } from "@/api/dependency-map";
import type { DependencyFlowEdge } from "./dependency-edge";
import {
	countExploredFamilies,
	describeGroup,
	exploreNetwork,
	type GroupTarget,
	getStepBounds,
	getStepsToDraw,
	getStepsToGroup,
	searchExploration,
	type TraverseWay,
} from "./dependency-exploration";
import { applyForceLayout } from "./dependency-force-layout";
import {
	buildGraphIndex,
	countFamilies,
	type DependencyFamily,
	type DependencyMapFilters,
	type DependencyMapLens,
	getMapEmphasis,
	NETWORK_FIT_MAX_ZOOM,
	NETWORK_FIT_PADDING,
	searchNodes,
	selectMapSubset,
} from "./dependency-graph";
import { DependencyMapCanvas } from "./dependency-map-canvas";
import { DependencyMapDrawer } from "./dependency-map-drawer";
import { DependencyMapLegend } from "./dependency-map-legend";
import { DependencyMapMenuItems } from "./dependency-map-menu-items";
import { DependencyMapToolbar } from "./dependency-map-toolbar";
import { DependencyMapViewBar } from "./dependency-map-view-bar";
import { DependencyMapViewToggle } from "./dependency-map-view-toggle";
import type { DependencyFlowNode } from "./dependency-node";
import { DependencySyncDialog } from "./dependency-sync-dialog";
import { ExpandedCanvasDialog } from "./expanded-canvas-dialog";
import { focusCanvasItem } from "./focus-canvas-item";
import { KeepChangesInView } from "./keep-changes-in-view";
import { MapOverlayCard } from "./map-overlay-card";
import { useDependencyGraph } from "./use-dependency-graph";
import {
	type DependencyMapViewChange,
	useDependencyMapView,
} from "./use-dependency-map-view";
import { useExpandableCanvas } from "./use-expandable-canvas";
import { useUserCatalogAccess } from "./use-user-catalog-access";

/** The map takes whatever room its page leaves (the page column is at least the viewport tall). */
const MAP_HEIGHT_CLASS = "min-h-96 flex-1";

/** Above this many items the map opens with a hint to search or explore. */
const LARGE_GRAPH = 1500;

/**
 * The Dependency Map: every engine and project on the platform and how they
 * depend on each other, on a canvas the backend lays out. Admins search it,
 * filter it, see what one user can reach, open an item's details beside the
 * canvas, and sync the automatic dependencies. Explore starts from one item
 * and grows a level at a time: upstream to what it uses, downstream to what
 * uses it, or both, from one item shown or from all of them, with each item
 * shown counting what is left to reveal from it. What an exploration shows is
 * drawn as rings around the item it starts from: what that item uses above
 * it, what uses it below, and every item one ring further out than the item
 * that revealed it, with the item a step went from held in place on screen.
 * Its bar keeps the trail of the steps taken, each a way back to that point,
 * and any set of items of one type that one item revealed can be drawn as
 * one card, which is pressed to draw them again. The filters and the lens
 * dim what they leave out, or, with the subset toggle on, the map draws only
 * what they keep: the whole network's laid out on its own, an exploration's
 * where the exploration placed it. Expand shows the whole map, drawer
 * included, in the window.
 */
export const DependencyMap = () => {
	const isMobile = useIsMobile();
	const {
		view,
		setView,
		clearFilters,
		startExploring,
		takeStep,
		undoStep,
		goToStep,
		resetExploration,
		stopExploring,
	} = useDependencyMapView();
	const flowRef = useRef<ReactFlowInstance<
		DependencyFlowNode,
		DependencyFlowEdge
	> | null>(null);
	const [isSyncOpen, setIsSyncOpen] = useState(false);
	const [userName, setUserName] = useState("");
	// the canvas remounts when the map expands or collapses, keeping its place
	const {
		isExpanded,
		startViewport,
		toggle: handleToggleExpand,
		collapse,
	} = useExpandableCanvas(flowRef);

	const { index, isLoading, isRefreshing, error, refresh } =
		useDependencyGraph();
	const isExploring = view.lens === "explore";
	const exploration = useMemo(
		() =>
			isExploring && index
				? exploreNetwork(index, view.exploreRootId, view.steps)
				: null,
		[isExploring, index, view.exploreRootId, view.steps],
	);
	const network = useMemo(
		() => (exploration ? buildGraphIndex(exploration.graph) : index),
		[exploration, index],
	);
	const userAccess = useUserCatalogAccess(
		view.lens === "access" ? view.userId : "",
		view.userType,
	);
	const reach = view.lens === "access" ? userAccess.reach : null;
	const hasSelection = view.selectedId !== "" || view.selectedEdgeId !== "";

	const filters = useMemo(
		(): DependencyMapFilters => ({
			families: view.families,
			links: view.links,
		}),
		[view.families, view.links],
	);

	const lens = useMemo((): DependencyMapLens => {
		if (exploration) {
			return {
				kind: "explore",
				rootId: exploration.rootId,
				revealedIds: exploration.revealedIds,
			};
		}
		if (view.lens === "access") {
			return { kind: "access", reach, showGaps: view.showGaps };
		}
		return { kind: "none" };
	}, [exploration, view.lens, view.showGaps, reach]);

	const drawn = useMemo(() => {
		if (!network || !view.showSubsetOnly) {
			return network;
		}
		const subset = selectMapSubset(network, filters, lens);
		if (
			subset.nodes.length === network.graph.nodes.length &&
			subset.edges.length === network.edges.size
		) {
			return network;
		}
		return buildGraphIndex(
			exploration
				? subset
				: applyForceLayout(subset, {
						previousPositions: network.nodes,
					}),
		);
	}, [network, view.showSubsetOnly, filters, lens, exploration]);
	const isSubsetDrawn = drawn !== network;

	const familyCounts = useMemo(() => {
		if (!network) {
			return new Map<DependencyFamily, number>();
		}
		return exploration && index
			? countExploredFamilies(index, exploration, network)
			: countFamilies(network);
	}, [exploration, index, network]);
	const drawnFamilyCounts = useMemo(() => {
		if (!drawn || drawn === network) {
			return familyCounts;
		}
		return exploration && index
			? countExploredFamilies(index, exploration, drawn)
			: countFamilies(drawn);
	}, [drawn, network, familyCounts, exploration, index]);

	const revealedBounds = useMemo(
		() => (exploration && drawn ? getStepBounds(exploration, drawn) : null),
		[exploration, drawn],
	);

	const groupLabels = useMemo(() => {
		if (!exploration || !index) {
			return null;
		}
		const labels = new Map<string, string>();
		for (const [id, group] of exploration.groupCards) {
			const items = describeGroup(index, group);
			labels.set(
				id,
				group.behindCount > 0
					? `${items}, and ${group.behindCount.toLocaleString()} more revealed through them`
					: items,
			);
		}
		return labels;
	}, [exploration, index]);

	const drawnItemCount = useMemo(() => {
		if (!drawn) {
			return 0;
		}
		let count = 0;
		for (const id of drawn.nodes.keys()) {
			if (!exploration?.groupCards.has(id)) {
				count++;
			}
		}
		return count;
	}, [drawn, exploration]);

	const matches = useMemo(() => {
		if (!drawn) {
			return [];
		}
		return exploration && index
			? searchExploration(index, exploration, drawn, view.query)
			: searchNodes(drawn, view.query);
	}, [drawn, exploration, index, view.query]);

	// recomputed for every node and edge, so only when an input changes
	const emphasis = useMemo(
		() =>
			drawn
				? getMapEmphasis(
						drawn,
						filters,
						lens,
						new Set(
							matches.map(
								(id) => exploration?.groupOf.get(id) ?? id,
							),
						),
					)
				: null,
		[drawn, filters, lens, matches, exploration],
	);

	const shownCount = useMemo(() => {
		if (!emphasis) {
			return 0;
		}
		let count = 0;
		for (const value of emphasis.nodes.values()) {
			if (value !== "dimmed") {
				count++;
			}
		}
		return count;
	}, [emphasis]);

	const handleClearSelection = (): void =>
		setView({ selectedId: "", selectedEdgeId: "" });

	const handleJump = (id: string): void => {
		const node = drawn?.nodes.get(id);
		if (node && drawn && !exploration?.groupCards.has(id)) {
			const { width, height } = drawn.graph.nodeSize;
			void flowRef.current?.setCenter(
				node.x + width / 2,
				node.y + height / 2,
				{ zoom: 1, duration: 400 },
			);
			setView({ selectedId: id, selectedEdgeId: "" });
			return;
		}
		if (!index?.nodes.has(id)) {
			return;
		}
		const steps = exploration
			? getStepsToDraw(index, exploration.rootId, view.steps, id)
			: view.steps;
		setView(
			steps === view.steps
				? { selectedId: id, selectedEdgeId: "" }
				: { steps, selectedId: id, selectedEdgeId: "" },
		);
	};

	const setGrouped = (target: GroupTarget, isGrouped: boolean): void => {
		if (index && exploration) {
			setView({
				steps: getStepsToGroup(
					index,
					exploration.rootId,
					view.steps,
					target,
					isGrouped,
				),
			});
		}
	};
	const handleGroup = (target: GroupTarget): void => setGrouped(target, true);
	const handleUngroup = (target: GroupTarget): void =>
		setGrouped(target, false);

	const handleSelectNode = (id: string): void => {
		const group = exploration?.groupCards.get(id);
		if (group) {
			handleUngroup(group.target);
			return;
		}
		// in Explore with nothing explored yet, the item clicked starts it
		if (isExploring && !exploration) {
			startExploring(id);
		} else {
			setView({ selectedId: id, selectedEdgeId: "" });
		}
	};

	const handleSelectEdge = (id: string): void => {
		if (index?.edges.has(id)) {
			setView({ selectedEdgeId: id });
		}
	};

	const handleTraverse = (
		id: string,
		direction: DependencyDirection,
	): void => {
		if (exploration?.hidden.has(id)) {
			takeStep({ kind: "item", id, direction });
		} else {
			startExploring(id, direction);
		}
	};

	const handleTraverseFromCard = useCallback(
		(id: string, way: TraverseWay) =>
			takeStep({ kind: "item", id, direction: way }),
		[takeStep],
	);

	const handleViewChange = (change: DependencyMapViewChange): void => {
		const isExploringSelected =
			change.lens === "explore" &&
			view.exploreRootId === "" &&
			view.selectedId !== "";
		setView(
			isExploringSelected
				? { ...change, exploreRootId: view.selectedId, steps: [] }
				: change,
		);
	};

	// Escape closes the drawer first. React bubbles keys out of portals, so a
	// menu or popover open over the map closes on its own Escape instead
	const handleKeyDown = (event: KeyboardEvent<HTMLDivElement>): void => {
		const isFromMap =
			event.target instanceof Node &&
			event.currentTarget.contains(event.target);
		if (event.key === "Escape" && hasSelection && isFromMap) {
			event.preventDefault();
			const openId = view.selectedEdgeId || view.selectedId;
			handleClearSelection();
			requestAnimationFrame(() => focusCanvasItem(openId));
		}
	};

	const isFiltered =
		view.query !== "" || view.families !== null || view.links !== "ALL";

	let canvasArea: ReactNode;
	if (!index && isLoading) {
		canvasArea = (
			<Skeleton
				className="size-full rounded-none"
				aria-label="Loading the ontology"
			/>
		);
	} else if (!index) {
		canvasArea = (
			<div className="p-4">
				<Alert variant="destructive">
					<AlertTitle>The ontology could not be read</AlertTitle>
					<AlertDescription className="flex flex-col items-start gap-2">
						{error ?? "Try again."}
						<Button
							type="button"
							size="sm"
							variant="outline"
							onClick={refresh}
						>
							<RefreshCw aria-hidden="true" />
							Retry
						</Button>
					</AlertDescription>
				</Alert>
			</div>
		);
	} else if (index.nodes.size === 0) {
		canvasArea = (
			<div className="flex size-full flex-col items-center justify-center gap-2 p-10 text-center">
				<Workflow
					className="text-muted-foreground size-8"
					aria-hidden="true"
				/>
				<P className="font-medium">No engines or projects yet</P>
				<Muted>Items appear here once they are created.</Muted>
			</div>
		);
	} else if (drawn && emphasis) {
		let notice: ReactNode = null;
		if (isSubsetDrawn && drawn.nodes.size === 0) {
			const hasFilters = view.families !== null || view.links !== "ALL";
			let reason = "The filters leave out every item.";
			if (lens.kind === "access" && lens.reach) {
				reason = hasFilters
					? "They can't use anything the filters keep."
					: "They can't use anything in the ontology.";
			} else if (exploration) {
				reason =
					"The filters leave out every item the exploration shows.";
			}
			notice = (
				<MapOverlayCard className="flex flex-col items-center gap-2 p-4 text-center">
					<P className="text-sm font-medium">Nothing to show</P>
					<Muted>{reason}</Muted>
					<div className="flex flex-wrap justify-center gap-2">
						{hasFilters ? (
							<Button
								type="button"
								size="sm"
								variant="outline"
								onClick={clearFilters}
							>
								<FilterX aria-hidden="true" />
								Clear Search and Filters
							</Button>
						) : null}
						<Button
							type="button"
							size="sm"
							variant="outline"
							onClick={() => setView({ showSubsetOnly: false })}
						>
							<Eye aria-hidden="true" />
							Show Everything
						</Button>
					</div>
				</MapOverlayCard>
			);
		} else if (index.edges.size === 0 && view.lens === "none") {
			notice = (
				<MapOverlayCard className="flex flex-col items-center gap-2 p-4 text-center">
					<P className="text-sm font-medium">
						No dependencies recorded yet
					</P>
					<Muted>
						Sync to work them out from every item's configuration.
					</Muted>
					<Button
						type="button"
						size="sm"
						onClick={() => setIsSyncOpen(true)}
					>
						<RefreshCcwDot aria-hidden="true" />
						Sync
					</Button>
				</MapOverlayCard>
			);
		} else if (isFiltered && shownCount === 0) {
			notice = (
				<MapOverlayCard className="flex flex-col items-center gap-2 p-4 text-center">
					<P className="text-sm font-medium">Nothing matches</P>
					<Muted>Everything in the ontology is dimmed.</Muted>
					<Button
						type="button"
						size="sm"
						variant="outline"
						onClick={clearFilters}
					>
						<FilterX aria-hidden="true" />
						Clear Search and Filters
					</Button>
				</MapOverlayCard>
			);
		} else if (
			index.graph.nodes.length > LARGE_GRAPH &&
			view.lens === "none" &&
			!isFiltered &&
			!hasSelection
		) {
			notice = (
				<MapOverlayCard className="px-3 py-1">
					<Muted>
						{index.graph.nodes.length.toLocaleString()} items.
						Search, or explore from an item, to focus.
					</Muted>
				</MapOverlayCard>
			);
		}
		canvasArea = (
			<DependencyMapCanvas
				index={drawn}
				isLaidOutOnClient={exploration !== null || isSubsetDrawn}
				emphasis={emphasis}
				reach={reach}
				hidden={exploration?.hidden ?? null}
				groupLabels={groupLabels}
				revealedAt={exploration?.revealedAt ?? null}
				stepCount={exploration ? view.steps.length : 0}
				onTraverse={handleTraverseFromCard}
				selectedId={view.selectedId}
				selectedEdgeId={view.selectedEdgeId}
				onSelectNode={handleSelectNode}
				onSelectEdge={handleSelectEdge}
				onClearSelection={handleClearSelection}
				onInit={(instance) => {
					flowRef.current = instance;
				}}
				defaultViewport={startViewport}
				renderMenu={(target) => (
					<DependencyMapMenuItems
						target={target}
						index={index}
						exploration={exploration}
						hasSelection={hasSelection}
						onSelectNode={handleSelectNode}
						onSelectEdge={handleSelectEdge}
						onJump={handleJump}
						onExploreFrom={startExploring}
						onTraverse={handleTraverse}
						onGroup={handleGroup}
						onUngroup={handleUngroup}
						onFitView={() =>
							void flowRef.current?.fitView({
								padding: NETWORK_FIT_PADDING,
								maxZoom: NETWORK_FIT_MAX_ZOOM,
								duration: 300,
							})
						}
						onClearSelection={handleClearSelection}
						onStopExploring={stopExploring}
					/>
				)}
			>
				<KeepChangesInView
					network={drawn}
					layoutKey={
						exploration
							? `explore:${exploration.rootId}`
							: "network"
					}
					stepCount={exploration ? view.steps.length : 0}
					revealedBounds={revealedBounds}
					anchorId={exploration?.anchorId ?? null}
				/>
				<Panel
					position="top-left"
					className="flex flex-col items-start gap-2"
				>
					<DependencyMapViewToggle
						lens={view.lens}
						onLensChange={(lens) => handleViewChange({ lens })}
					/>
					{view.lens === "none" ? null : (
						<DependencyMapViewBar
							index={index}
							view={view}
							exploration={exploration}
							drawnCount={drawnItemCount}
							onViewChange={setView}
							onTraverseAll={(direction) =>
								takeStep({ kind: "all", direction })
							}
							onUndo={undoStep}
							onReset={resetExploration}
							onGoToStep={goToStep}
							onGroup={handleGroup}
							onUngroup={handleUngroup}
							onStopExploring={stopExploring}
							onJump={handleJump}
							userName={userName}
							onUserNameChange={setUserName}
							reach={reach}
							isAccessLoading={userAccess.isLoading}
							accessError={
								view.lens === "access" ? userAccess.error : null
							}
						/>
					)}
				</Panel>
				<Panel position="bottom-right">
					<DependencyMapLegend
						familyCounts={drawnFamilyCounts}
						families={view.families}
						isShowingGaps={view.lens === "access" && view.showGaps}
						isShowingAccess={view.lens === "access"}
					/>
				</Panel>
				{notice ? <Panel position="top-center">{notice}</Panel> : null}
			</DependencyMapCanvas>
		);
	}

	// on a phone the drawer takes the canvas's place until it is closed
	const isDrawerShown = index !== null && hasSelection;
	const isCanvasShown = !(isMobile && isDrawerShown);

	const mapArea = (
		// biome-ignore lint/a11y/noStaticElementInteractions: Escape here only closes the drawer; the drawer's Close button does the same
		<div
			className={cn(
				"flex min-h-0 flex-col gap-4",
				isExpanded ? "size-full" : MAP_HEIGHT_CLASS,
			)}
			onKeyDown={handleKeyDown}
		>
			{index ? (
				<DependencyMapToolbar
					familyCounts={familyCounts}
					view={view}
					onViewChange={handleViewChange}
					onClearFilters={clearFilters}
					matches={matches}
					onJump={handleJump}
					isRefreshing={isRefreshing}
					onRefresh={refresh}
					onSync={() => setIsSyncOpen(true)}
					isExpanded={isExpanded}
					onToggleExpand={handleToggleExpand}
				/>
			) : null}
			{index && error ? (
				<Alert variant="destructive">
					<AlertDescription>{error}</AlertDescription>
				</Alert>
			) : null}
			{/* the canvas and the drawer are two cards side by side, as the board draws them */}
			<div className="flex min-h-0 flex-1 gap-4">
				{isCanvasShown ? (
					<div className="relative min-w-0 flex-1">{canvasArea}</div>
				) : null}
				{isDrawerShown && index ? (
					<div
						className={cn(
							"shrink-0",
							isMobile ? "w-full" : "w-100",
						)}
					>
						<DependencyMapDrawer
							index={index}
							selectedId={view.selectedId}
							selectedEdgeId={view.selectedEdgeId}
							reach={reach}
							exploration={exploration}
							onClose={handleClearSelection}
							onTraverse={handleTraverse}
							onJump={handleJump}
							onSelectEdge={handleSelectEdge}
						/>
					</div>
				) : null}
			</div>
		</div>
	);

	return (
		<>
			{isExpanded ? (
				<ExpandedCanvasDialog
					title="Ontology"
					placeholderClassName={MAP_HEIGHT_CLASS}
					onEscape={() => {
						// Escape closes the drawer before it collapses the map
						if (!hasSelection) {
							return false;
						}
						handleClearSelection();
						return true;
					}}
					onCollapse={collapse}
				>
					{mapArea}
				</ExpandedCanvasDialog>
			) : (
				mapArea
			)}
			<DependencySyncDialog
				open={isSyncOpen}
				onOpenChange={setIsSyncOpen}
				index={index}
				onSynced={refresh}
				onJump={handleJump}
			/>
		</>
	);
};
