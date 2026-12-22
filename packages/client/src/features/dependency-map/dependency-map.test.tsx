import {
	act,
	cleanup,
	fireEvent,
	render,
	screen,
	waitFor,
	within,
} from "@testing-library/react";
import type { ReactNode } from "react";
import { MemoryRouter, Route, Routes } from "react-router";
import { afterEach, describe, expect, it, vi } from "vitest";
import { DEPENDENCY_ROLE_LABELS } from "@/features/catalog/dependencies/catalog-dependency";
import { DependencyMapPage } from "@/pages/settings/dependency-map.page";
import type { HiddenNeighbors, TraverseWay } from "./dependency-exploration";
import type { GraphMenuTarget } from "./dependency-flow-canvas";
import { getNetworkBounds } from "./dependency-graph";
import { DependencyMap } from "./dependency-map";
import type { KeepChangesInViewProps } from "./keep-changes-in-view";

// the drawer's scroll area measures itself; jsdom has no ResizeObserver
globalThis.ResizeObserver ??= class {
	observe(): void {}
	unobserve(): void {}
	disconnect(): void {}
};
Element.prototype.scrollIntoView = vi.fn();

const GRAPH = {
	nodes: [
		{
			id: "agent",
			kind: "PROJECT",
			type: "WORKSPACE",
			name: "Claims Agent",
			x: 0,
			y: 0,
		},
		{
			id: "model",
			kind: "ENGINE",
			type: "MODEL",
			name: "GPT Model",
			x: 400,
			y: 0,
		},
		{
			id: "lonely",
			kind: "ENGINE",
			type: "DATABASE",
			name: "Claims DB",
			x: 0,
			y: 400,
		},
		{
			id: "app",
			kind: "PROJECT",
			type: "CODE",
			name: "Intake App",
			x: -400,
			y: 0,
		},
	],
	edges: [
		{
			id: "agent|model|AGENT_MODEL",
			source: "agent",
			target: "model",
			role: "AGENT_MODEL",
			isAutomatic: true,
		},
		{
			id: "app|agent|AUTOMATION_NODE",
			source: "app",
			target: "agent",
			role: "AUTOMATION_NODE",
			isAutomatic: true,
		},
	],
};

/** Two agents and an app use the model, and one of the agents uses a database. */
const GROUP_GRAPH: typeof GRAPH = {
	nodes: [
		{
			id: "model",
			kind: "ENGINE",
			type: "MODEL",
			name: "GPT Model",
			x: 0,
			y: 0,
		},
		{
			id: "agent",
			kind: "PROJECT",
			type: "WORKSPACE",
			name: "Claims Agent",
			x: 400,
			y: 0,
		},
		{
			id: "triage",
			kind: "PROJECT",
			type: "WORKSPACE",
			name: "Triage Agent",
			x: 800,
			y: 0,
		},
		{
			id: "app",
			kind: "PROJECT",
			type: "CODE",
			name: "Intake App",
			x: 0,
			y: 400,
		},
		{
			id: "db",
			kind: "ENGINE",
			type: "DATABASE",
			name: "Claims DB",
			x: 400,
			y: 400,
		},
	],
	edges: [
		{
			id: "agent|model|AGENT_MODEL",
			source: "agent",
			target: "model",
			role: "AGENT_MODEL",
			isAutomatic: true,
		},
		{
			id: "triage|model|AGENT_MODEL",
			source: "triage",
			target: "model",
			role: "AGENT_MODEL",
			isAutomatic: true,
		},
		{
			id: "app|model|APP_MODEL",
			source: "app",
			target: "model",
			role: "APP_MODEL",
			isAutomatic: true,
		},
		{
			id: "agent|db|AGENT_DATABASE",
			source: "agent",
			target: "db",
			role: "AGENT_DATABASE",
			isAutomatic: true,
		},
	],
};

/** The address of an exploration of {@link GROUP_GRAPH} that shows what uses the model. */
const GROUP_PATH =
	"/settings/ontology?lens=explore&focus=model&step=down:model";

const mocks = vi.hoisted(() => ({
	pixel: {
		status: "SUCCESS" as "SUCCESS" | "ERROR" | "LOADING",
		error: null as Error | null,
	},
	graph: null as typeof GRAPH | null,
	refresh: vi.fn(),
	runPixel: vi.fn(),
	follow: vi.fn(),
	graphPixels: new Set<string>(),
	adminMode: true,
}));

vi.mock("@semoss/sdk/react", () => ({
	runPixel: mocks.runPixel,
	usePixel: (pixel: string) => {
		if (!pixel.startsWith("AdminGetCatalogDependencyGraph")) {
			return {
				status: "INITIAL",
				data: null,
				error: null,
				refresh: vi.fn(),
			};
		}
		mocks.graphPixels.add(pixel);
		return {
			status: mocks.pixel.status,
			data:
				mocks.pixel.status === "SUCCESS"
					? (mocks.graph ?? GRAPH)
					: null,
			error: mocks.pixel.error,
			refresh: mocks.refresh,
		};
	},
	useSession: () => false,
}));

vi.mock("@semoss/shared", async (importOriginal) => ({
	...(await importOriginal<typeof import("@semoss/shared")>()),
	AppCatalogAvatar: () => <span data-testid="project-image" />,
	EngineSubtypeIcon: () => <span data-testid="engine-logo" />,
	PersonIdentity: ({ name }: { name: string }) => <span>{name}</span>,
	useCatalogImageUrl: () => "",
}));

vi.mock("@semoss/ui/next", async (importOriginal) => ({
	...(await importOriginal<typeof import("@semoss/ui/next")>()),
	useIsMobile: () => false,
}));

vi.mock("@/hooks/useSettings", () => ({
	useSettings: () => ({ adminMode: mocks.adminMode }),
}));

// the map's overlays sit in React Flow panels, which need its store
vi.mock("@xyflow/react", async (importOriginal) => ({
	...(await importOriginal<typeof import("@xyflow/react")>()),
	Panel: ({ children }: { children: ReactNode }) => <div>{children}</div>,
}));

vi.mock("./keep-changes-in-view", () => ({
	KeepChangesInView: (props: KeepChangesInViewProps) => {
		mocks.follow(props);
		return null;
	},
}));

// React Flow needs layout jsdom lacks; the canvas lists its nodes instead,
// each with its counts as buttons, inside the real right-click menu
vi.mock("./dependency-map-canvas", async () => {
	const { useEffect, useState } = await import("react");
	const { ContextMenu, ContextMenuContent, ContextMenuTrigger } =
		await import("@semoss/ui/next");
	return {
		DependencyMapCanvas: ({
			index,
			emphasis,
			hidden,
			revealedAt,
			stepCount,
			onTraverse,
			onSelectNode,
			onInit,
			renderMenu,
			children,
		}: {
			index: { graph: { nodes: { id: string; name: string }[] } };
			emphasis: { nodes: Map<string, string> };
			hidden: ReadonlyMap<string, HiddenNeighbors> | null;
			revealedAt: ReadonlyMap<string, number> | null;
			stepCount: number;
			onTraverse: (id: string, way: TraverseWay) => void;
			onSelectNode: (id: string) => void;
			onInit: (instance: {
				fitView: () => void;
				setCenter: () => void;
				getViewport: () => { x: number; y: number; zoom: number };
			}) => void;
			renderMenu: (target: GraphMenuTarget) => ReactNode;
			children: ReactNode;
		}) => {
			const [target, setTarget] = useState<GraphMenuTarget>({
				kind: "pane",
			});
			useEffect(() => {
				onInit({
					fitView: () => undefined,
					setCenter: () => undefined,
					getViewport: () => ({ x: 0, y: 0, zoom: 1 }),
				});
			}, [onInit]);
			const items = renderMenu(target);
			return (
				<ContextMenu>
					<ContextMenuTrigger asChild disabled={!items}>
						<section aria-label="Canvas">
							<ul aria-label="Items">
								{index.graph.nodes.map((node) => (
									<li
										key={node.id}
										data-emphasis={emphasis.nodes.get(
											node.id,
										)}
										data-step={revealedAt?.get(node.id)}
										data-step-count={stepCount}
									>
										<button
											type="button"
											className="react-flow__node"
											data-id={node.id}
											onClick={() =>
												onSelectNode(node.id)
											}
											onContextMenu={() =>
												setTarget({
													kind: "node",
													id: node.id,
												})
											}
										>
											{node.name}
										</button>
										{(
											[
												["DEPENDENCIES", "Upstream"],
												["DEPENDENTS", "Downstream"],
											] as const
										).map(([way, label]) => {
											const count =
												way === "DEPENDENCIES"
													? hidden?.get(node.id)
															?.upstream
													: hidden?.get(node.id)
															?.downstream;
											return count ? (
												<button
													key={way}
													type="button"
													onClick={() =>
														onTraverse(node.id, way)
													}
												>
													{`Traverse ${label} From ${node.name} (${count})`}
												</button>
											) : null;
										})}
									</li>
								))}
							</ul>
							{children}
						</section>
					</ContextMenuTrigger>
					{items ? (
						<ContextMenuContent className="w-56">
							{items}
						</ContextMenuContent>
					) : null}
				</ContextMenu>
			);
		},
	};
});

afterEach(() => {
	cleanup();
	mocks.pixel = { status: "SUCCESS", error: null };
	mocks.graph = null;
	mocks.refresh.mockReset();
	mocks.runPixel.mockReset();
	mocks.follow.mockReset();
	mocks.graphPixels.clear();
	mocks.adminMode = true;
});

const renderMap = (path = "/settings/ontology") =>
	render(
		<MemoryRouter initialEntries={[path]}>
			<Routes>
				<Route path="/settings/ontology" element={<DependencyMap />} />
			</Routes>
		</MemoryRouter>,
	);

const canvasItem = (name: string) =>
	within(screen.getByRole("list", { name: "Items" }))
		.getByRole("button", { name })
		.closest("li");

/** The names of the items the canvas draws, in its order. */
const drawnItems = (): string[] =>
	within(screen.getByRole("list", { name: "Items" }))
		.getAllByRole("listitem")
		.map((item) => item.querySelector("button")?.textContent ?? "");

/** What the canvas was last asked to keep in view. */
const lastFollowed = (): KeepChangesInViewProps | undefined =>
	mocks.follow.mock.lastCall?.[0];

/** The Explore bar's trail of steps. */
const trail = () => screen.getByRole("navigation", { name: "Steps taken" });

/** Waits for a menu that was open to be gone, so the canvas can be read again. */
const waitForMenuToClose = () =>
	waitFor(() => expect(screen.queryByRole("menu")).toBeNull());

describe("DependencyMap", () => {
	it("opens on All, and marks the view showing", () => {
		renderMap();
		const all = screen.getByRole("radio", { name: "All" });
		const explore = screen.getByRole("radio", { name: "Explore" });
		expect(all).toHaveAttribute("aria-checked", "true");
		expect(explore).toHaveAttribute("aria-checked", "false");
		fireEvent.click(explore);
		expect(explore).toHaveAttribute("aria-checked", "true");
		expect(all).toHaveAttribute("aria-checked", "false");
	});

	it("dims the types the filters hide, with no item count in the toolbar", async () => {
		renderMap();
		expect(screen.queryByText(/items,/)).toBeNull();
		fireEvent.click(screen.getByRole("button", { name: "Filters" }));
		const models = await screen.findByRole("checkbox", { name: "Models" });
		expect(models).toBeChecked();
		// hiding a type dims its items rather than moving anything
		fireEvent.click(models);
		expect(canvasItem("GPT Model")).toHaveAttribute(
			"data-emphasis",
			"dimmed",
		);
		expect(canvasItem("Claims Agent")).toHaveAttribute(
			"data-emphasis",
			"normal",
		);
		expect(
			screen.getByRole("button", { name: "Filters, 1 on" }),
		).toBeInTheDocument();
	});

	it("hides every type with Hide All, keeps only the type checked next, and shows them all again", async () => {
		renderMap();
		const names = ["Claims Agent", "GPT Model", "Claims DB", "Intake App"];
		fireEvent.click(screen.getByRole("button", { name: "Filters" }));
		const hideAll = await screen.findByRole("button", { name: "Hide All" });
		const showAll = screen.getByRole("button", { name: "Show All" });
		expect(showAll).toBeDisabled();

		fireEvent.click(hideAll);
		expect(hideAll).toBeDisabled();
		for (const name of names) {
			expect(canvasItem(name)).toHaveAttribute("data-emphasis", "dimmed");
		}
		const models = screen.getByRole("checkbox", { name: "Models" });
		expect(models).not.toBeChecked();

		fireEvent.click(models);
		expect(models).toBeChecked();
		expect(
			screen.getByRole("checkbox", { name: "Agents" }),
		).not.toBeChecked();
		expect(canvasItem("GPT Model")).toHaveAttribute(
			"data-emphasis",
			"normal",
		);
		for (const name of ["Claims Agent", "Claims DB", "Intake App"]) {
			expect(canvasItem(name)).toHaveAttribute("data-emphasis", "dimmed");
		}

		fireEvent.click(showAll);
		expect(showAll).toBeDisabled();
		expect(screen.getByRole("checkbox", { name: "Agents" })).toBeChecked();
		for (const name of names) {
			expect(canvasItem(name)).toHaveAttribute("data-emphasis", "normal");
		}
		expect(
			screen.getByRole("button", { name: "Filters" }),
		).toBeInTheDocument();
	});

	it("offers the links of one role in alphabetical order, leaving out Manual", async () => {
		renderMap();
		fireEvent.click(screen.getByRole("button", { name: "Filters" }));
		fireEvent.click(await screen.findByRole("combobox", { name: "Links" }));
		const labels = within(
			await screen.findByRole("group", { name: "One role" }),
		)
			.getAllByRole("option")
			.map((option) => option.textContent ?? "");
		expect(labels).toEqual(
			[...labels].sort((first, second) => first.localeCompare(second)),
		);
		expect(labels).toHaveLength(
			Object.keys(DEPENDENCY_ROLE_LABELS).length - 1,
		);
		expect(labels).not.toContain("Manual");
		expect(labels[0]).toBe("Agent Model");
		expect(labels[labels.length - 1]).toBe("Topic Vector");
	});

	it("keeps the legend folded on the canvas until asked", () => {
		renderMap();
		const canvas = screen.getByRole("region", { name: "Canvas" });
		expect(
			within(canvas).queryByRole("list", { name: "Types" }),
		).toBeNull();
		fireEvent.click(
			within(canvas).getByRole("button", { name: "Show the legend" }),
		);
		expect(
			within(canvas).getByRole("list", { name: "Types" }),
		).toHaveTextContent("Models");
	});

	it("highlights search matches and jumps to one", () => {
		renderMap();
		const search = screen.getByRole("searchbox", {
			name: "Search the ontology by name or id",
		});
		fireEvent.change(search, { target: { value: "claims" } });
		expect(canvasItem("Claims Agent")).toHaveAttribute(
			"data-emphasis",
			"match",
		);
		expect(canvasItem("GPT Model")).toHaveAttribute(
			"data-emphasis",
			"dimmed",
		);
		expect(screen.getByText("2 matches")).toBeInTheDocument();

		fireEvent.keyDown(search, { key: "Enter" });
		expect(screen.getByText("1 of 2")).toBeInTheDocument();
		expect(
			screen.getByRole("complementary", { name: "Claims Agent" }),
		).toBeInTheDocument();
	});

	it("opens a drawer beside the canvas with what an item uses and what uses it", () => {
		renderMap();
		fireEvent.click(screen.getByRole("button", { name: "GPT Model" }));
		const drawer = screen.getByRole("complementary", { name: "GPT Model" });
		expect(screen.queryByRole("dialog")).toBeNull();
		// the name is only the title; opening it is an icon action
		expect(
			within(drawer).getByRole("heading", { name: "GPT Model" }),
		).toBeInTheDocument();
		const open = within(drawer).getByRole("link", {
			name: /Open in Catalog/,
		});
		expect(open).toHaveAttribute("href", "/model/model");
		expect(open).toHaveAttribute("target", "_blank");
		// nothing upstream: that traversal is off, and says why, keeping focus
		expect(
			within(drawer).getByRole("button", { name: "Uses nothing" }),
		).toHaveAttribute("aria-disabled", "true");
		// the sections fold: Overview starts open, the rest closed
		expect(
			within(drawer).getByRole("button", { name: "Overview" }),
		).toHaveAttribute("aria-expanded", "true");
		const lineage = within(drawer).getByRole("button", {
			name: "Lineage, 0 upstream, 2 downstream",
		});
		expect(lineage).toHaveAttribute("aria-expanded", "false");
		fireEvent.click(lineage);
		expect(
			within(drawer).getByRole("region", { name: "Downstream" }),
		).toHaveTextContent("Claims Agent");
		expect(
			within(drawer).getByRole("region", { name: "Upstream" }),
		).toHaveTextContent("None");
	});

	it("links an item to its security and audit views in Resource Governance", () => {
		renderMap();
		fireEvent.click(screen.getByRole("button", { name: "GPT Model" }));
		const drawer = screen.getByRole("complementary", { name: "GPT Model" });
		fireEvent.click(
			within(drawer).getByRole("button", { name: "Security" }),
		);
		const audit = within(drawer).getByRole("link", {
			name: /Audit Trail \(opens in a new tab\)/,
		});
		expect(audit).toHaveAttribute(
			"href",
			"/settings/resources/MODEL/model?tab=audit-trail",
		);
		expect(audit).toHaveAttribute("target", "_blank");
		expect(
			within(drawer).getByRole("link", { name: /^Apps/ }),
		).toHaveAttribute("href", "/settings/resources/MODEL/model?tab=apps");
	});

	it("closes the drawer with Close or Escape", () => {
		renderMap();
		fireEvent.click(screen.getByRole("button", { name: "GPT Model" }));
		fireEvent.click(screen.getByRole("button", { name: "Close details" }));
		expect(screen.queryByRole("complementary")).toBeNull();

		fireEvent.click(screen.getByRole("button", { name: "GPT Model" }));
		fireEvent.keyDown(
			screen.getByRole("complementary", { name: "GPT Model" }),
			{
				key: "Escape",
			},
		);
		expect(screen.queryByRole("complementary")).toBeNull();
	});

	it("moves focus into the drawer, and back to the item when it closes", async () => {
		renderMap();
		const item = screen.getByRole("button", { name: "GPT Model" });
		fireEvent.click(item);
		const drawer = screen.getByRole("complementary", { name: "GPT Model" });
		expect(
			within(drawer).getByRole("heading", { name: "GPT Model" }),
		).toHaveFocus();
		fireEvent.click(screen.getByRole("button", { name: "Close details" }));
		await waitFor(() =>
			expect(
				screen.getByRole("button", { name: "GPT Model" }),
			).toHaveFocus(),
		);
	});

	it("explores from an item's right-click menu", async () => {
		renderMap();
		fireEvent.contextMenu(
			screen.getByRole("button", { name: "GPT Model" }),
		);
		const menu = await screen.findByRole("menu");
		// the model uses nothing, so there is nothing upstream to traverse
		expect(
			within(menu).getByRole("menuitem", { name: "Traverse Upstream" }),
		).toHaveAttribute("data-disabled");
		expect(
			within(menu).getByRole("menuitem", { name: "Explore From Here" }),
		).toBeInTheDocument();
		expect(
			within(menu).getByRole("menuitem", { name: /Open in Catalog/ }),
		).toHaveAttribute("href", "/model/model");
		fireEvent.click(
			within(menu).getByRole("menuitem", { name: "Traverse Downstream" }),
		);
		expect(drawnItems()).toEqual(["GPT Model", "Claims Agent"]);
		expect(canvasItem("GPT Model")).toHaveAttribute(
			"data-emphasis",
			"root",
		);
		expect(canvasItem("Claims Agent")).toHaveAttribute(
			"data-emphasis",
			"revealed",
		);
		expect(screen.getByRole("radio", { name: "Explore" })).toHaveAttribute(
			"aria-checked",
			"true",
		);
	});

	it("traverses what uses an item from its drawer, and says when all of it is shown", () => {
		renderMap();
		fireEvent.click(screen.getByRole("button", { name: "GPT Model" }));
		fireEvent.click(
			screen.getByRole("button", { name: "Traverse Downstream (1)" }),
		);
		expect(drawnItems()).toEqual(["GPT Model", "Claims Agent"]);
		expect(
			screen.getByRole("button", {
				name: "Everything that uses it is shown",
			}),
		).toHaveAttribute("aria-disabled", "true");
		expect(
			screen.getByText(
				"Showing 2 items. One level out: 1 more downstream.",
			),
		).toBeInTheDocument();
	});

	it("explores from the item clicked in the Explore view, and stops", () => {
		renderMap();
		fireEvent.click(screen.getByRole("radio", { name: "Explore" }));
		expect(
			screen.getByText(
				"Click an item in the ontology, or press Enter on it, to explore from it.",
			),
		).toBeInTheDocument();
		fireEvent.click(screen.getByRole("button", { name: "Claims Agent" }));
		expect(drawnItems()).toEqual(["Claims Agent"]);
		expect(canvasItem("Claims Agent")).toHaveAttribute(
			"data-emphasis",
			"root",
		);
		expect(
			screen.getByRole("complementary", { name: "Claims Agent" }),
		).toBeInTheDocument();
		expect(
			screen.getByText(
				"Showing 1 item. One level out: 1 more upstream, 1 more downstream.",
			),
		).toBeInTheDocument();

		fireEvent.click(screen.getByRole("button", { name: "Stop Exploring" }));
		expect(drawnItems()).toHaveLength(4);
		expect(screen.getByRole("radio", { name: "All" })).toHaveAttribute(
			"aria-checked",
			"true",
		);
	});

	it("explores from the item open when Explore is picked", () => {
		renderMap();
		fireEvent.click(screen.getByRole("button", { name: "GPT Model" }));
		fireEvent.click(screen.getByRole("radio", { name: "Explore" }));
		expect(drawnItems()).toEqual(["GPT Model"]);
	});

	it("grows an exploration a level at a time from the counts on its items", () => {
		renderMap("/settings/ontology?lens=explore&focus=model");
		expect(drawnItems()).toEqual(["GPT Model"]);
		expect(lastFollowed()).toMatchObject({
			layoutKey: "explore:model",
			stepCount: 0,
			revealedBounds: null,
			anchorId: "model",
		});

		fireEvent.click(
			screen.getByRole("button", {
				name: "Traverse Downstream From GPT Model (1)",
			}),
		);
		expect(drawnItems()).toEqual(["GPT Model", "Claims Agent"]);
		expect(canvasItem("Claims Agent")).toHaveAttribute(
			"data-emphasis",
			"revealed",
		);

		fireEvent.click(
			screen.getByRole("button", {
				name: "Traverse Downstream From Claims Agent (1)",
			}),
		);
		expect(drawnItems()).toEqual([
			"GPT Model",
			"Claims Agent",
			"Intake App",
		]);
		expect(canvasItem("Claims Agent")).toHaveAttribute(
			"data-emphasis",
			"normal",
		);
		expect(canvasItem("Intake App")).toHaveAttribute(
			"data-emphasis",
			"revealed",
		);
		expect(
			screen.getByText(
				"Showing 3 items. Everything linked to them is shown.",
			),
		).toBeInTheDocument();
		const followed = lastFollowed();
		expect(followed).toMatchObject({
			layoutKey: "explore:model",
			stepCount: 2,
			anchorId: "agent",
		});
		expect(followed?.network.nodes.size).toBe(3);
		expect(followed?.revealedBounds).toEqual(
			getNetworkBounds({
				nodes: ["agent", "app"].flatMap((id) => {
					const drawn = followed?.network.nodes.get(id);
					return drawn ? [drawn] : [];
				}),
				nodeSize: { width: 240, height: 64 },
			}),
		);
	});

	it("traverses every item shown at once, takes it back, and starts over", () => {
		renderMap("/settings/ontology?lens=explore&focus=agent");
		expect(
			screen.getByRole("button", { name: "Undo Last Step" }),
		).toBeDisabled();
		fireEvent.click(
			screen.getByRole("button", {
				name: "Traverse Every Item Both Ways (2)",
			}),
		);
		expect(drawnItems()).toEqual([
			"Claims Agent",
			"GPT Model",
			"Intake App",
		]);
		expect(
			screen.getByRole("button", { name: "Nothing more upstream" }),
		).toHaveAttribute("aria-disabled", "true");
		expect(
			screen.getByText(
				"Showing 3 items. Everything linked to them is shown.",
			),
		).toBeInTheDocument();

		fireEvent.click(screen.getByRole("button", { name: "Undo Last Step" }));
		expect(drawnItems()).toEqual(["Claims Agent"]);

		fireEvent.click(
			screen.getByRole("button", {
				name: "Traverse Every Item Upstream (1)",
			}),
		);
		expect(drawnItems()).toEqual(["Claims Agent", "GPT Model"]);
		fireEvent.click(screen.getByRole("button", { name: "Start Over" }));
		expect(drawnItems()).toEqual(["Claims Agent"]);
	});

	it("keeps a trail of the steps taken, and goes back to any of them", () => {
		renderMap("/settings/ontology?lens=explore&focus=model");
		expect(
			screen.queryByRole("navigation", { name: "Steps taken" }),
		).toBeNull();
		fireEvent.click(
			screen.getByRole("button", {
				name: "Traverse Downstream From GPT Model (1)",
			}),
		);
		fireEvent.click(
			screen.getByRole("button", {
				name: "Traverse Downstream From Claims Agent (1)",
			}),
		);
		expect(within(trail()).getAllByRole("listitem")).toHaveLength(3);
		expect(
			within(trail()).getByText(
				"Step 2, the last: Downstream from Claims Agent: 1 revealed",
			),
		).toBeInTheDocument();
		expect(canvasItem("GPT Model")).not.toHaveAttribute("data-step");
		expect(canvasItem("Claims Agent")).toHaveAttribute("data-step", "1");
		expect(canvasItem("Intake App")).toHaveAttribute("data-step", "2");
		expect(canvasItem("Intake App")).toHaveAttribute(
			"data-step-count",
			"2",
		);
		expect(
			within(trail()).queryByRole("button", {
				name: /^Go back to step 2/,
			}),
		).toBeNull();

		fireEvent.click(
			within(trail()).getByRole("button", {
				name: "Go back to step 1: Downstream from GPT Model: 1 revealed",
			}),
		);
		expect(drawnItems()).toEqual(["GPT Model", "Claims Agent"]);
		expect(within(trail()).getAllByRole("listitem")).toHaveLength(2);

		fireEvent.click(
			within(trail()).getByRole("button", {
				name: "Go back to the starting item alone",
			}),
		);
		expect(drawnItems()).toEqual(["GPT Model"]);
		expect(
			screen.queryByRole("navigation", { name: "Steps taken" }),
		).toBeNull();
	});

	it("folds the steps between the first and the last three into a menu past five steps", async () => {
		mocks.graph = GROUP_GRAPH;
		const agents = "down:WORKSPACE:model";
		renderMap(
			`${GROUP_PATH}&step=group:${agents}&step=ungroup:${agents}&step=group:${agents}&step=ungroup:${agents}&step=up`,
		);
		expect(within(trail()).getAllByRole("listitem")).toHaveLength(6);
		expect(
			within(trail()).getByRole("button", {
				name: "Go back to step 1: Downstream from GPT Model: 3 revealed",
			}),
		).toBeInTheDocument();
		expect(
			within(trail()).queryByRole("button", {
				name: /^Go back to step 2/,
			}),
		).toBeNull();
		expect(
			within(trail()).getByText(
				"Step 6, the last: Upstream from every item: 1 revealed",
			),
		).toBeInTheDocument();
		expect(canvasItem("Claims DB")).toHaveAttribute("data-step", "6");

		const fold = within(trail()).getByRole("button", {
			name: "Show Steps 2 to 3",
		});
		act(() => fold.focus());
		fireEvent.keyDown(fold, { key: "ArrowDown" });
		expect(await screen.findAllByRole("menuitem")).toHaveLength(2);
		fireEvent.click(
			screen.getByRole("menuitem", {
				name: "Go back to step 2: Grouped 2 Agents that use GPT Model",
			}),
		);
		await waitForMenuToClose();
		expect(drawnItems()).toEqual(["GPT Model", "Intake App", "2 Agents"]);
		expect(within(trail()).getAllByRole("listitem")).toHaveLength(3);
		expect(
			within(trail()).getByText(
				"Step 2, the last: Grouped 2 Agents that use GPT Model",
			),
		).toBeInTheDocument();
	});

	it("draws a set of items as one card from the bar's menu, and takes that back when the card is pressed", async () => {
		mocks.graph = GROUP_GRAPH;
		renderMap(GROUP_PATH);
		expect(drawnItems()).toEqual([
			"GPT Model",
			"Intake App",
			"Claims Agent",
			"Triage Agent",
		]);
		const menuButton = screen.getByRole("button", {
			name: "Group Items Into One Card",
		});
		act(() => menuButton.focus());
		fireEvent.keyDown(menuButton, { key: "ArrowDown" });
		const agents = await screen.findByRole("menuitemcheckbox", {
			name: "2 Agents That Use GPT Model",
		});
		expect(agents).toHaveAttribute("aria-checked", "false");
		expect(screen.getAllByRole("menuitemcheckbox")).toHaveLength(1);

		fireEvent.click(agents);
		expect(
			await screen.findByRole("menuitemcheckbox", {
				name: "2 Agents That Use GPT Model",
			}),
		).toHaveAttribute("aria-checked", "true");
		fireEvent.keyDown(screen.getByRole("menu"), { key: "Escape" });
		await waitForMenuToClose();

		expect(drawnItems()).toEqual(["GPT Model", "Intake App", "2 Agents"]);
		expect(canvasItem("2 Agents")).toHaveAttribute(
			"data-emphasis",
			"revealed",
		);
		expect(
			screen.getByText(
				"Showing 4 items. 2 are in 1 group. One level out: 1 more upstream.",
			),
		).toBeInTheDocument();
		expect(
			screen.getByRole("button", {
				name: "Group Items Into One Card (1 grouped)",
			}),
		).toBeInTheDocument();
		expect(
			within(trail()).getByText(
				"Step 2, the last: Grouped 2 Agents that use GPT Model",
			),
		).toBeInTheDocument();
		expect(lastFollowed()).toMatchObject({
			stepCount: 2,
			anchorId: "model",
		});

		fireEvent.click(screen.getByRole("button", { name: "2 Agents" }));
		expect(drawnItems()).toEqual([
			"GPT Model",
			"Intake App",
			"Claims Agent",
			"Triage Agent",
		]);
		expect(
			screen.getByText(
				"Showing 4 items. One level out: 1 more upstream.",
			),
		).toBeInTheDocument();
		expect(
			within(trail()).getByText(
				"Step 1, the last: Downstream from GPT Model: 3 revealed",
			),
		).toBeInTheDocument();
		expect(within(trail()).getAllByRole("listitem")).toHaveLength(2);
		expect(screen.queryByRole("complementary")).toBeNull();
	});

	it("says what can be grouped while the exploration shows no set to group", async () => {
		renderMap("/settings/ontology?lens=explore&focus=model");
		const menuButton = screen.getByRole("button", {
			name: "Group Items Into One Card",
		});
		act(() => menuButton.focus());
		fireEvent.keyDown(menuButton, { key: "ArrowDown" });
		expect(
			within(await screen.findByRole("menu")).getByText(
				/^Nothing to group yet\./,
			),
		).toBeInTheDocument();
		expect(screen.queryByRole("menuitemcheckbox")).toBeNull();
	});

	it("groups and ungroups from the right-click menu of an item, of the item that revealed it, and of the card", async () => {
		mocks.graph = GROUP_GRAPH;
		renderMap(GROUP_PATH);
		fireEvent.contextMenu(
			screen.getByRole("button", { name: "Claims Agent" }),
		);
		fireEvent.click(
			await screen.findByRole("menuitem", { name: "Group the 2 Agents" }),
		);
		await waitForMenuToClose();
		expect(drawnItems()).toEqual(["GPT Model", "Intake App", "2 Agents"]);

		fireEvent.contextMenu(screen.getByRole("button", { name: "2 Agents" }));
		const cardMenu = await screen.findByRole("menu");
		expect(
			within(cardMenu).getByText("2 Agents That Use GPT Model"),
		).toBeInTheDocument();
		expect(
			within(cardMenu).queryByRole("menuitem", { name: "Open Details" }),
		).toBeNull();
		fireEvent.click(
			within(cardMenu).getByRole("menuitem", { name: "Ungroup" }),
		);
		await waitForMenuToClose();
		expect(drawnItems()).toHaveLength(4);

		fireEvent.contextMenu(
			screen.getByRole("button", { name: "GPT Model" }),
		);
		fireEvent.click(
			await screen.findByRole("menuitem", { name: "Group Its 2 Agents" }),
		);
		await waitForMenuToClose();
		expect(drawnItems()).toEqual(["GPT Model", "Intake App", "2 Agents"]);

		fireEvent.contextMenu(
			screen.getByRole("button", { name: "GPT Model" }),
		);
		expect(
			await screen.findByRole("menuitem", {
				name: "Ungroup Its 2 Agents",
			}),
		).toBeInTheDocument();
	});

	it("opens an exploration with a group from its address, traverses from the items in the card, and ungroups them", () => {
		mocks.graph = GROUP_GRAPH;
		renderMap(`${GROUP_PATH}&step=group:down:WORKSPACE:model`);
		expect(drawnItems()).toEqual(["GPT Model", "Intake App", "2 Agents"]);
		fireEvent.click(
			screen.getByRole("button", {
				name: "Traverse Every Item Upstream (1)",
			}),
		);
		expect(drawnItems()).toEqual(["GPT Model", "Intake App", "2 Agents"]);
		expect(
			screen.getByText(
				"Showing 5 items. 3 are in 1 group. Everything linked to them is shown.",
			),
		).toBeInTheDocument();

		fireEvent.click(screen.getByRole("button", { name: "2 Agents" }));
		expect(drawnItems()).toEqual([
			"GPT Model",
			"Intake App",
			"Claims Agent",
			"Triage Agent",
			"Claims DB",
		]);
		expect(
			within(trail()).getByText(
				"Step 4, the last: Ungrouped 2 Agents that use GPT Model",
			),
		).toBeInTheDocument();
		expect(
			screen.getByText(
				"Showing 5 items. Everything linked to them is shown.",
			),
		).toBeInTheDocument();
	});

	it("finds an item in a group's card by search, and draws it on its own when jumped to", () => {
		mocks.graph = GROUP_GRAPH;
		renderMap(`${GROUP_PATH}&step=group:down:WORKSPACE:model`);
		const search = screen.getByRole("searchbox", {
			name: "Search the ontology by name or id",
		});
		fireEvent.change(search, { target: { value: "triage" } });
		expect(screen.getByText("1 match")).toBeInTheDocument();
		expect(canvasItem("2 Agents")).toHaveAttribute(
			"data-emphasis",
			"match",
		);
		expect(canvasItem("Intake App")).toHaveAttribute(
			"data-emphasis",
			"dimmed",
		);

		fireEvent.keyDown(search, { key: "Enter" });
		expect(drawnItems()).toEqual([
			"GPT Model",
			"Intake App",
			"Claims Agent",
			"Triage Agent",
		]);
		expect(canvasItem("Triage Agent")).toHaveAttribute(
			"data-emphasis",
			"match",
		);
		expect(
			screen.getByRole("complementary", { name: "Triage Agent" }),
		).toBeInTheDocument();
	});

	it("shows an item opened from the drawer that the exploration does not show yet", () => {
		renderMap("/settings/ontology?lens=explore&focus=agent&selected=agent");
		const drawer = screen.getByRole("complementary", {
			name: "Claims Agent",
		});
		fireEvent.click(
			within(drawer).getByRole("button", {
				name: "Lineage, 1 upstream, 1 downstream",
			}),
		);
		fireEvent.click(
			within(
				within(drawer).getByRole("region", { name: "Downstream" }),
			).getByRole("button", { name: /Intake App/ }),
		);
		expect(drawnItems()).toEqual(["Claims Agent", "Intake App"]);
		expect(canvasItem("Intake App")).toHaveAttribute(
			"data-emphasis",
			"revealed",
		);
		expect(
			screen.getByRole("complementary", { name: "Intake App" }),
		).toBeInTheDocument();
	});

	it("keeps the exploration while another view shows", () => {
		renderMap(
			"/settings/ontology?lens=explore&focus=model&step=down:model",
		);
		expect(drawnItems()).toEqual(["GPT Model", "Claims Agent"]);
		fireEvent.click(screen.getByRole("radio", { name: "All" }));
		expect(drawnItems()).toHaveLength(4);
		expect(lastFollowed()).toMatchObject({
			layoutKey: "network",
			stepCount: 0,
		});
		fireEvent.click(screen.getByRole("radio", { name: "Explore" }));
		expect(drawnItems()).toEqual(["GPT Model", "Claims Agent"]);
	});

	it("draws only what the filters keep with the subset toggle on, and everything with it off", () => {
		renderMap("/settings/ontology?types=CODE,WORKSPACE,DATABASE");
		expect(drawnItems()).toHaveLength(4);
		const toggle = screen.getByRole("button", {
			name: "Show only what the filters keep",
		});
		expect(toggle).toHaveAttribute("aria-pressed", "false");
		fireEvent.click(toggle);
		expect(toggle).toHaveAttribute("aria-pressed", "true");
		expect(drawnItems()).toEqual([
			"Claims Agent",
			"Claims DB",
			"Intake App",
		]);
		expect(lastFollowed()?.network.nodes.size).toBe(3);
		fireEvent.click(toggle);
		expect(drawnItems()).toHaveLength(4);
	});

	it("says when the subset is empty, and shows everything again", () => {
		renderMap("/settings/ontology?types=SKILL&subset=1");
		expect(
			within(screen.getByRole("list", { name: "Items" })).queryAllByRole(
				"listitem",
			),
		).toHaveLength(0);
		expect(screen.getByText("Nothing to show")).toBeInTheDocument();
		expect(
			screen.getByText("The filters leave out every item."),
		).toBeInTheDocument();
		fireEvent.click(
			screen.getByRole("button", { name: "Show Everything" }),
		);
		expect(drawnItems()).toHaveLength(4);
		expect(screen.queryByText("Nothing to show")).toBeNull();
	});

	it("draws only an exploration's items the filters keep, counting the rest", () => {
		renderMap(
			"/settings/ontology?lens=explore&focus=model&step=down:model&types=MODEL&subset=1",
		);
		expect(drawnItems()).toEqual(["GPT Model"]);
		expect(
			screen.getByText(
				"Showing 1 of 2 items. One level out: 1 more downstream.",
			),
		).toBeInTheDocument();
		expect(lastFollowed()).toMatchObject({
			layoutKey: "explore:model",
			stepCount: 1,
			revealedBounds: null,
			anchorId: "model",
		});
	});

	it("moves the subset toggle into the User Access bar, off until a user is picked", () => {
		renderMap("/settings/ontology?lens=access");
		expect(
			screen.queryByRole("button", {
				name: "Show only what the filters keep",
			}),
		).toBeNull();
		expect(
			screen.getByRole("button", { name: "Show only what they can use" }),
		).toBeDisabled();
	});

	it("opens a link to a Trace as an exploration from its item", () => {
		renderMap("/settings/ontology?focus=agent&lens=trace&dir=DEPENDENCIES");
		expect(drawnItems()).toEqual(["Claims Agent", "GPT Model"]);
		expect(canvasItem("Claims Agent")).toHaveAttribute(
			"data-emphasis",
			"root",
		);
		expect(canvasItem("GPT Model")).toHaveAttribute(
			"data-emphasis",
			"revealed",
		);
		expect(
			screen.getByRole("complementary", { name: "Claims Agent" }),
		).toBeInTheDocument();
	});

	it("reads the whole network once for every view", () => {
		renderMap("/settings/ontology?lens=explore&focus=model");
		fireEvent.click(
			screen.getByRole("button", {
				name: "Traverse Downstream From GPT Model (1)",
			}),
		);
		fireEvent.click(screen.getByRole("radio", { name: "All" }));
		expect([...mocks.graphPixels]).toEqual([
			"AdminGetCatalogDependencyGraph();",
		]);
	});

	it("expands the map into the window, drawer included", async () => {
		renderMap();
		fireEvent.click(
			screen.getByRole("button", { name: "Expand the ontology" }),
		);
		const expanded = await screen.findByRole("dialog", {
			name: "Ontology",
		});
		fireEvent.click(
			within(expanded).getByRole("button", { name: "GPT Model" }),
		);
		expect(
			within(expanded).getByRole("complementary", { name: "GPT Model" }),
		).toBeInTheDocument();
		fireEvent.click(
			within(expanded).getByRole("button", {
				name: "Collapse the ontology",
			}),
		);
		await waitFor(() => expect(screen.queryByRole("dialog")).toBeNull());
	});

	it("syncs the automatic dependencies and reads the map again", async () => {
		mocks.runPixel.mockResolvedValue({
			pixelReturn: [
				{
					operationType: ["OPERATION"],
					output: {
						engines: 2,
						agents: 1,
						automations: 0,
						blocks: 0,
						code: 0,
						failed: ["model"],
					},
				},
			],
		});
		renderMap();
		fireEvent.click(screen.getByRole("button", { name: "Sync" }));
		const dialog = await screen.findByRole("dialog");
		// only the chosen items are read, so nothing runs until one is chosen
		fireEvent.click(within(dialog).getByRole("button", { name: "Sync" }));
		expect(
			within(dialog).getByText("Choose at least one item to sync."),
		).toBeInTheDocument();
		expect(mocks.runPixel).not.toHaveBeenCalled();
		fireEvent.click(
			within(dialog).getByRole("checkbox", { name: /^GPT Model/ }),
		);
		fireEvent.click(within(dialog).getByRole("button", { name: "Sync 1" }));
		expect(
			await within(dialog).findByText(
				"Synced. The map shows the new links.",
			),
		).toBeInTheDocument();
		expect(
			within(dialog).getByText("1 could not be read"),
		).toBeInTheDocument();
		expect(
			within(dialog).getByRole("button", { name: "GPT Model" }),
		).toBeInTheDocument();
		expect(mocks.refresh).toHaveBeenCalledTimes(1);
	});

	it("shows why the map could not be read, with Retry", () => {
		mocks.pixel = { status: "ERROR", error: new Error("Not an admin") };
		renderMap();
		expect(screen.getByText("Not an admin")).toBeInTheDocument();
		fireEvent.click(screen.getByRole("button", { name: "Retry" }));
		expect(mocks.refresh).toHaveBeenCalled();
	});
});

describe("DependencyMapPage", () => {
	it("sends anyone outside admin mode back to Settings", async () => {
		mocks.adminMode = false;
		render(
			<MemoryRouter initialEntries={["/settings/ontology"]}>
				<Routes>
					<Route path="/settings" element={<p>Settings home</p>} />
					<Route
						path="/settings/ontology"
						element={<DependencyMapPage />}
					/>
				</Routes>
			</MemoryRouter>,
		);
		await waitFor(() =>
			expect(screen.getByText("Settings home")).toBeInTheDocument(),
		);
	});
});
