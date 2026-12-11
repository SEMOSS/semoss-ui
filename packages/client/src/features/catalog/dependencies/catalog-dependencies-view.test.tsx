import {
	cleanup,
	fireEvent,
	render,
	screen,
	waitFor,
	within,
} from "@testing-library/react";
import type { ReactNode } from "react";
import { MemoryRouter } from "react-router";
import { afterEach, describe, expect, it, vi } from "vitest";
import type { Role } from "@semoss/sdk";
import type { Project } from "@semoss/shared";
import type { GraphMenuTarget } from "@/features/dependency-map/dependency-flow-canvas";
import { ProjectCatalogDependenciesPage } from "@/pages/project/project-dependencies.page";
import { CatalogDependenciesView } from "./catalog-dependencies-view";
import type { CanvasEditState } from "./catalog-dependency-canvas";
import type { DependencyGraphView } from "./catalog-dependency-graph";

// the dialog's checkboxes and radios measure themselves; jsdom has no ResizeObserver
globalThis.ResizeObserver ??= class {
	observe(): void {}
	unobserve(): void {}
	disconnect(): void {}
};

const mocks = vi.hoisted(() => ({
	project: {
		project_type: "CODE",
		permission: "OWNER",
	},
	runPixel: vi.fn(),
	/**
	 * The project context's refresh, which reads the project again with the
	 * page kept mounted
	 */
	refreshProject: vi.fn(),
	/** What Add Dependency's search lists */
	options: [] as {
		engine_id: string;
		engine_name: string;
		engine_type: string;
		engine_user_permission?: number;
	}[],
	/** What `GetCatalogDependencyGraph` replies for the owner, as the backend sends it */
	reply: null as unknown,
	graphError: undefined as Error | undefined,
	/** The view's own refresh of its graph */
	refreshGraph: vi.fn(),
}));

// text reads as its key, with the values put in it
vi.mock("@semoss/i18n", () => ({
	useTranslation: () => ({
		t: (key: string, options?: Record<string, unknown>) =>
			options ? `${key} ${JSON.stringify(options)}` : key,
	}),
}));

// the guard needs a data router; the views here render in a memory router
vi.mock("@/features/bulk-access-management/use-unsaved-changes-guard", () => ({
	useUnsavedChangesGuard: () => ({
		state: "unblocked",
		proceed: undefined,
		reset: undefined,
	}),
}));

vi.mock("@semoss/sdk/react", () => ({
	runPixel: mocks.runPixel,
	usePixel: () => ({
		status: mocks.graphError ? "ERROR" : "SUCCESS",
		data: mocks.graphError ? null : mocks.reply,
		error: mocks.graphError,
		refresh: mocks.refreshGraph,
	}),
	useSessionInsight: () => ({ insightId: "insight-1" }),
	useIteratorPixel: (
		_pixel: unknown,
		_next: unknown,
		map: (response: unknown) => unknown[],
	) => ({
		data: map(mocks.options),
		isLoading: false,
		hasMore: false,
		next: vi.fn(),
	}),
}));

// the drawer sits beside the canvas on a wide screen
vi.mock("@semoss/ui/next", async (importOriginal) => ({
	...(await importOriginal<typeof import("@semoss/ui/next")>()),
	useIsMobile: () => false,
	useDebouncedValue: (value: string) => value,
}));

vi.mock("@semoss/shared", () => ({
	AppCatalogAvatar: () => <span data-testid="project-avatar" />,
	EngineSubtypeIcon: () => <span data-testid="engine-icon" />,
	useCatalogImageUrl: () => "",
}));

// a canvas overlay, such as Add Dependency's "+", outside React Flow's store
vi.mock("@xyflow/react", async (importOriginal) => ({
	...(await importOriginal<typeof import("@xyflow/react")>()),
	Panel: ({ children }: { children?: ReactNode }) => <div>{children}</div>,
}));

// the canvas is React Flow, which jsdom cannot lay out: draw each item it is
// handed as a button, with its Remove or Undo while editing
vi.mock("./catalog-dependency-canvas", async () => {
	const { useState } = await import("react");
	const { ContextMenu, ContextMenuContent, ContextMenuTrigger } =
		await import("@semoss/ui/next");
	return {
		CatalogDependencyCanvas: (props: {
			view: DependencyGraphView;
			onSelect: (id: string) => void;
			renderMenu: (target: GraphMenuTarget) => ReactNode;
			edit?: CanvasEditState;
			children?: ReactNode;
		}) => {
			const [target, setTarget] = useState<GraphMenuTarget>({
				kind: "pane",
			});
			const items = props.renderMenu(target);
			return (
				<ContextMenu>
					<ContextMenuTrigger asChild disabled={!items}>
						<div>
							<ul aria-label="Dependency graph">
								{props.view.nodes.map((node) => (
									<li
										key={node.id}
										data-testid={`node-${node.id}`}
									>
										<button
											type="button"
											onClick={() =>
												props.onSelect(node.id)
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
										{props.edit?.links.has(node.id) ? (
											props.edit.links.get(node.id)
												?.isRemoved ? (
												<button
													type="button"
													onClick={() =>
														props.edit?.onRestore(
															node.id,
														)
													}
												>
													{`Undo ${node.name}`}
												</button>
											) : (
												<button
													type="button"
													onClick={() =>
														props.edit?.onRemove(
															node.id,
														)
													}
												>
													{`Remove ${node.name}`}
												</button>
											)
										) : null}
									</li>
								))}
							</ul>
							{props.children}
						</div>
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

vi.mock("@/hooks/use-project", () => ({
	useProject: () => ({
		project: {
			project_id: "owner-1",
			project_name: "Owner",
			project_type: mocks.project.project_type,
		},
		permission: mocks.project.permission,
		dependencies: [],
		refresh: mocks.refreshProject,
	}),
}));

afterEach(() => {
	cleanup();
	mocks.runPixel.mockReset();
	mocks.refreshProject.mockReset();
	mocks.options = [];
	mocks.reply = null;
	mocks.graphError = undefined;
	mocks.refreshGraph.mockReset();
});

/** A node or a link of a `GetCatalogDependencyGraph` reply, as the backend sends it. */
type Reply = Record<string, unknown>;

const HELD = { permission: 3, accessSource: "DIRECT" } as const;

const AGENT: Reply = {
	id: "agent-1",
	kind: "PROJECT",
	type: "WORKSPACE",
	name: "Helpdesk",
	side: "ROOT",
	depth: 0,
	permission: 1,
	accessSource: "DIRECT",
};
const MODEL: Reply = {
	id: "model-1",
	kind: "ENGINE",
	type: "MODEL",
	name: "GPT",
	description: "The model's own catalog description",
	side: "DEPENDENCIES",
	depth: 1,
	...HELD,
};
const VECTOR: Reply = {
	id: "vector-1",
	kind: "ENGINE",
	type: "VECTOR",
	name: "Policies",
	side: "DEPENDENCIES",
	depth: 1,
	...HELD,
};
/** A skill the user can see and ask for, but not use */
const SKILL: Reply = {
	id: "skill-1",
	kind: "PROJECT",
	type: "SKILL",
	name: "Search",
	discoverable: true,
	side: "DEPENDENCIES",
	depth: 1,
};
/** A database the user cannot see: the backend sends no name */
const DATABASE: Reply = {
	id: "db-1",
	kind: "ENGINE",
	type: "DATABASE",
	side: "DEPENDENCIES",
	depth: 1,
	isPrivate: true,
};
const EMBEDDER: Reply = {
	id: "embedder-1",
	kind: "ENGINE",
	type: "MODEL",
	name: "Embedder",
	side: "DEPENDENCIES",
	depth: 2,
	permission: 1,
	accessSource: "DIRECT",
};
/** A model the GPT model routes to, which the user cannot see */
const JUDGE: Reply = {
	id: "judge-1",
	kind: "ENGINE",
	type: "MODEL",
	side: "DEPENDENCIES",
	depth: 2,
	isPrivate: true,
};

const link = (source: string, target: string, fields: Reply = {}): Reply => ({
	id: `${source}|${target}|${fields.role ?? "AGENT_MODEL"}`,
	source,
	target,
	role: "AGENT_MODEL",
	isAutomatic: true,
	...fields,
});

const MANUAL = { role: "MANUAL", isAutomatic: false } as const;

const LINKS: Reply[] = [
	link("agent-1", "model-1", {
		description: "The agent answers with this model",
	}),
	link("agent-1", "model-1", {
		...MANUAL,
		name: "Drafting",
		description: "Writes the first draft",
	}),
	link("agent-1", "vector-1", { role: "KNOWLEDGE" }),
	link("agent-1", "skill-1", MANUAL),
	link("agent-1", "db-1", MANUAL),
	link("vector-1", "embedder-1", { role: "EMBEDDER" }),
];
const NODES = [MODEL, VECTOR, SKILL, DATABASE, EMBEDDER];

/**
 * Sets what the backend replies for the agent: itself, the items the links
 * given reach, and the links, as it sends only what is linked.
 */
const replyWith = (nodes: Reply[], links: Reply[]): void => {
	mocks.reply = {
		root: "agent-1",
		nodes: [
			AGENT,
			...nodes.filter((node) =>
				links.some(
					(each) =>
						each.source === node.id || each.target === node.id,
				),
			),
		],
		edges: links,
	};
};

/** Renders the view for an agent owner. */
const renderAgentView = ({
	nodes = NODES,
	links = LINKS,
	canEdit = true,
	onRefresh = vi.fn(),
}: {
	nodes?: Reply[];
	links?: Reply[];
	canEdit?: boolean;
	onRefresh?: () => void;
} = {}) => {
	replyWith(nodes, links);
	return render(
		<MemoryRouter>
			<CatalogDependenciesView
				catalogId="agent-1"
				catalogName="Helpdesk"
				canEdit={canEdit}
				onDependenciesChanged={onRefresh}
			/>
		</MemoryRouter>,
	);
};

/** The toolbar's Save, named by what it would do or why it is off. */
const saveButton = () => screen.getByTestId("catalogDependenciesView-save-btn");

/** Traverses from an item one way, from its right-click menu. */
const traverseFromMenu = async (
	name: string,
	label: "Traverse Upstream" | "Traverse Downstream",
) => {
	fireEvent.contextMenu(
		within(
			screen.getByRole("list", { name: "Dependency graph" }),
		).getByRole("button", { name }),
	);
	fireEvent.click(await screen.findByRole("menuitem", { name: label }));
};

const openNode = (name: string) => {
	fireEvent.click(
		within(
			screen.getByRole("list", { name: "Dependency graph" }),
		).getByRole("button", { name }),
	);
	// the drawer opens beside the canvas
	return screen.getByRole("complementary");
};

describe("CatalogDependenciesView", () => {
	it('draws the owner and what it uses, a private one as "Private Resource"', () => {
		renderAgentView();
		const graph = screen.getByRole("list", { name: "Dependency graph" });
		for (const name of ["Helpdesk", "GPT", "Policies", "Search"]) {
			expect(
				within(graph).getByRole("button", { name }),
			).toBeInTheDocument();
		}
		expect(
			within(graph).getByRole("button", { name: "Private Resource" }),
		).toBeInTheDocument();
	});

	it("opens showing every level read, with no traverse buttons on the cards", () => {
		renderAgentView();
		expect(screen.queryByRole("button", { name: /Traverse/ })).toBeNull();
		// the embedder is two links away, beyond the vector database, whose
		// dependencies the owner's read already holds
		expect(screen.getByTestId("node-embedder-1")).toBeInTheDocument();
		expect(mocks.runPixel).not.toHaveBeenCalled();
	});

	it("hides, and traverses again, from an item's right-click menu, with no counts and no page change", async () => {
		renderAgentView();
		const rightClick = (name: string) =>
			fireEvent.contextMenu(
				within(
					screen.getByRole("list", { name: "Dependency graph" }),
				).getByRole("button", { name }),
			);
		rightClick("Policies");
		const menu = await screen.findByRole("menu");
		expect(
			within(menu).queryByRole("menuitem", { name: /View Its Ontology/ }),
		).toBeNull();
		expect(within(menu).queryByText(/\(\d+\)/)).toBeNull();
		fireEvent.click(
			within(menu).getByRole("menuitem", { name: "Hide Upstream" }),
		);
		expect(screen.queryByTestId("node-embedder-1")).toBeNull();
		rightClick("Policies");
		fireEvent.click(
			await screen.findByRole("menuitem", { name: "Traverse Upstream" }),
		);
		expect(screen.getByTestId("node-embedder-1")).toBeInTheDocument();
		expect(mocks.runPixel).not.toHaveBeenCalled();
	});

	it("goes back to the direct links, and shows all again, from the canvas's right-click menu", async () => {
		renderAgentView();
		const graph = screen.getByRole("list", { name: "Dependency graph" });
		// everything read is on the canvas, so there is nothing more to show
		fireEvent.contextMenu(graph);
		expect(
			await screen.findByRole("menuitem", { name: "Show All Links" }),
		).toHaveAttribute("data-disabled");
		fireEvent.click(
			screen.getByRole("menuitem", { name: "Show Direct Links" }),
		);
		expect(screen.queryByTestId("node-embedder-1")).toBeNull();

		fireEvent.contextMenu(graph);
		expect(
			await screen.findByRole("menuitem", {
				name: "Show Direct Links",
			}),
		).toHaveAttribute("data-disabled");
		fireEvent.click(
			screen.getByRole("menuitem", { name: "Show All Links" }),
		);
		expect(screen.getByTestId("node-embedder-1")).toBeInTheDocument();
		expect(mocks.runPixel).not.toHaveBeenCalled();
	});

	it("reads what else uses a dependency when traversing downstream from it", async () => {
		mocks.runPixel.mockResolvedValue({
			errors: [],
			pixelReturn: [
				{
					output: {
						root: "model-1",
						nodes: [
							{ ...MODEL, side: "ROOT", depth: 0 },
							{
								id: "other-agent",
								kind: "PROJECT",
								type: "WORKSPACE",
								name: "Other Agent",
								side: "DEPENDENTS",
								depth: 1,
								...HELD,
							},
						],
						edges: [link("other-agent", "model-1")],
						hiddenCount: 0,
					},
				},
			],
		});
		renderAgentView();
		await traverseFromMenu("GPT", "Traverse Downstream");
		expect(
			await screen.findByTestId("node-other-agent"),
		).toBeInTheDocument();
		expect(mocks.runPixel).toHaveBeenCalledWith(
			'GetCatalogDependencyGraph(catalogId="model-1", direction="DEPENDENTS", depth=[1]);',
		);
	});

	it("reads what a dependent uses when traversing upstream from it", async () => {
		const PORTAL: Reply = {
			id: "portal-1",
			kind: "PROJECT",
			type: "CODE",
			name: "Portal",
			side: "DEPENDENTS",
			depth: 1,
			...HELD,
		};
		mocks.runPixel.mockResolvedValue({
			errors: [],
			pixelReturn: [
				{
					output: {
						root: "portal-1",
						nodes: [
							{ ...PORTAL, side: "ROOT", depth: 0 },
							{
								id: "store-1",
								kind: "ENGINE",
								type: "STORAGE",
								name: "Store",
								side: "DEPENDENCIES",
								depth: 1,
								...HELD,
							},
						],
						edges: [
							link("portal-1", "store-1", {
								role: "CODE_REFERENCE",
							}),
						],
						hiddenCount: 0,
					},
				},
			],
		});
		renderAgentView({
			nodes: [...NODES, PORTAL],
			links: [...LINKS, link("portal-1", "agent-1", MANUAL)],
		});
		await traverseFromMenu("Portal", "Traverse Upstream");
		expect(await screen.findByTestId("node-store-1")).toBeInTheDocument();
		expect(mocks.runPixel).toHaveBeenCalledWith(
			'GetCatalogDependencyGraph(catalogId="portal-1", direction="DEPENDENCIES");',
		);
	});

	it("shows nothing new when a traversal's read is refused", async () => {
		mocks.runPixel.mockResolvedValue({
			errors: ["You cannot view this model"],
			pixelReturn: [],
		});
		renderAgentView();
		const graph = screen.getByRole("list", { name: "Dependency graph" });
		const before = within(graph).getAllByRole("listitem").length;
		await traverseFromMenu("GPT", "Traverse Downstream");
		await waitFor(() => expect(mocks.runPixel).toHaveBeenCalledOnce());
		expect(within(graph).getAllByRole("listitem")).toHaveLength(before);
		// once refused, the way can be tried again from the menu
		fireEvent.contextMenu(
			within(graph).getByRole("button", { name: "GPT" }),
		);
		expect(
			await screen.findByRole("menuitem", {
				name: "Traverse Downstream",
			}),
		).not.toHaveAttribute("data-disabled");
	});

	it("offers what fits the item in its right-click menu", async () => {
		renderAgentView();
		const graph = screen.getByRole("list", { name: "Dependency graph" });
		fireEvent.contextMenu(
			within(graph).getByRole("button", { name: "Search" }),
		);
		const menu = await screen.findByRole("menu");
		expect(
			within(menu).getByRole("menuitem", { name: /Open in Catalog/ }),
		).toHaveAttribute("href", "/skill/skill-1");
		fireEvent.click(
			within(menu).getByRole("menuitem", { name: "Request Access" }),
		);
		expect(
			await screen.findByRole("dialog", {
				name: "Request Access to Search",
			}),
		).toBeInTheDocument();
	});

	it("finds an item beyond the direct links and opens it in the drawer", async () => {
		renderAgentView();
		fireEvent.contextMenu(
			screen.getByRole("list", { name: "Dependency graph" }),
		);
		fireEvent.click(
			await screen.findByRole("menuitem", {
				name: "Show Direct Links",
			}),
		);
		expect(screen.queryByTestId("node-embedder-1")).toBeNull();
		const search = screen.getByRole("searchbox", {
			name: "Search the ontology by name or id",
		});
		fireEvent.change(search, { target: { value: "Embedder" } });
		fireEvent.keyDown(search, { key: "Enter" });
		// the traversals that reach it are shown, and it opens beside the canvas
		expect(screen.getByTestId("node-embedder-1")).toBeInTheDocument();
		expect(
			within(screen.getByRole("complementary")).getByRole("heading", {
				name: "Embedder",
			}),
		).toBeInTheDocument();
	});

	it("expands to fill the window, drawer included", () => {
		renderAgentView();
		openNode("GPT");
		fireEvent.click(
			screen.getByRole("button", { name: "Expand the ontology" }),
		);
		const expanded = screen.getByRole("dialog", {
			name: "Helpdesk's Ontology",
		});
		expect(
			within(expanded).getByRole("complementary", { name: "GPT" }),
		).toBeInTheDocument();
		fireEvent.click(
			within(expanded).getByRole("button", {
				name: "Collapse the ontology",
			}),
		);
		expect(screen.queryByRole("dialog")).toBeNull();
	});

	it("offers only the details of a private item", async () => {
		renderAgentView();
		const graph = screen.getByRole("list", { name: "Dependency graph" });
		fireEvent.contextMenu(
			within(graph).getByRole("button", { name: "Private Resource" }),
		);
		const menu = await screen.findByRole("menu");
		expect(
			within(menu).getByRole("menuitem", { name: "Open Details" }),
		).toBeInTheDocument();
		expect(
			within(menu).queryByRole("menuitem", { name: /Request/ }),
		).toBeNull();
		expect(
			within(menu).queryByRole("menuitem", { name: /Catalog/ }),
		).toBeNull();
	});

	it("shows the item's role, automatic note, manual name and missing-access warning", () => {
		// the model routes to another the user cannot see
		renderAgentView({
			nodes: [...NODES, JUDGE],
			links: [
				...LINKS,
				link("model-1", "judge-1", { role: "ROUTE_MODEL" }),
			],
		});
		const sheet = openNode("GPT");
		expect(
			within(sheet).getByRole("heading", { name: "GPT" }),
		).toBeInTheDocument();
		expect(
			within(sheet).getByText("The model's own catalog description"),
		).toBeInTheDocument();
		expect(within(sheet).getByText("Read-Only")).toBeInTheDocument();
		// one target in two roles: Configuration, open from the start, lists
		// both links, each with its type
		const configuration = within(sheet)
			.getByRole("button", { name: /^Configuration/ })
			.closest("[data-slot='accordion-item']");
		expect(configuration).not.toBeNull();
		const entries = within(configuration as HTMLElement).getAllByRole(
			"listitem",
		);
		expect(entries).toHaveLength(2);
		const automatic = entries.find((entry) =>
			within(entry).queryByText("Automatic"),
		);
		const manual = entries.find((entry) =>
			within(entry).queryByText("Manual"),
		);
		expect(automatic).toBeDefined();
		expect(manual).toBeDefined();
		const automaticEntry = within(automatic as HTMLElement);
		expect(automaticEntry.getByText("Agent Model")).toBeInTheDocument();
		expect(
			automaticEntry.getByText("The agent answers with this model"),
		).toBeInTheDocument();
		expect(automaticEntry.getByText("Read-Only Here")).toBeInTheDocument();
		expect(
			automaticEntry.getByRole("link", { name: "Helpdesk's Editor" }),
		).toHaveAttribute("href", expect.stringContaining("agent-1"));
		const manualEntry = within(manual as HTMLElement);
		// the name is plain text, not a chip
		expect(manualEntry.getByText("Drafting").tagName).toBe("DD");
		expect(
			manualEntry.getByText("Writes the first draft"),
		).toBeInTheDocument();
		expect(
			within(configuration as HTMLElement).queryByRole("button", {
				name: /^Code/,
			}),
		).toBeNull();
		// Lineage, which starts folded, lists each link on one row, as the
		// admin Ontology does: the item, its type (and a manual link's name)
		// under it, and the link's kind at the end
		fireEvent.click(
			within(sheet).getByRole("button", { name: /^Lineage/ }),
		);
		// the agent's two links to the model come into it, so Downstream
		const downstream = within(
			within(sheet).getByRole("region", { name: "Downstream" }),
		);
		expect(downstream.getAllByRole("listitem")).toHaveLength(2);
		expect(downstream.getByText("Agent Model")).toBeInTheDocument();
		expect(downstream.getByText("Manual")).toBeInTheDocument();
		expect(downstream.getByText(/, Drafting$/)).toBeInTheDocument();
		expect(
			within(sheet).getByText(
				/You don't have access to all dependencies/,
			),
		).toBeInTheDocument();
		expect(
			within(sheet).queryByRole("button", { name: /Request Access/ }),
		).not.toBeInTheDocument();
		expect(
			within(sheet).getByRole("link", { name: /View Its Ontology/ }),
		).toHaveAttribute("href", "/model/model-1/ontology");
	});

	it("syncs the automatic dependencies from the configuration and reads them again", async () => {
		mocks.runPixel.mockResolvedValue({
			errors: [],
			pixelReturn: [{ output: { automatic: 3 } }],
		});
		const onRefresh = vi.fn();
		renderAgentView({ onRefresh });
		fireEvent.click(
			screen.getByRole("button", { name: "Sync Dependencies" }),
		);

		await waitFor(() => expect(onRefresh).toHaveBeenCalledOnce());
		expect(mocks.refreshGraph).toHaveBeenCalledOnce();
		expect(mocks.runPixel).toHaveBeenCalledWith(
			'SyncCatalogDependencies(catalogId="agent-1");',
		);
		expect(
			screen.getByRole("button", { name: "Sync Dependencies" }),
		).toBeEnabled();
	});

	it("keeps the dependencies as read when a sync is refused", async () => {
		mocks.runPixel.mockResolvedValue({
			errors: ["You cannot edit this agent"],
			pixelReturn: [],
		});
		const onRefresh = vi.fn();
		renderAgentView({ onRefresh });
		fireEvent.click(
			screen.getByRole("button", { name: "Sync Dependencies" }),
		);

		await waitFor(() =>
			expect(
				screen.getByRole("button", { name: "Sync Dependencies" }),
			).toBeEnabled(),
		);
		expect(mocks.runPixel).toHaveBeenCalledOnce();
		expect(onRefresh).not.toHaveBeenCalled();
		expect(mocks.refreshGraph).not.toHaveBeenCalled();
	});

	it("puts Edit Dependencies and Sync Dependencies beside Expand, and in the empty state", () => {
		renderAgentView();
		const actions = within(
			screen.getByRole("group", { name: "Ontology actions" }),
		);
		expect(
			actions.getByRole("button", { name: "Sync Dependencies" }),
		).toBeInTheDocument();
		expect(
			actions.getByRole("button", { name: "Edit Dependencies" }),
		).toBeInTheDocument();
		expect(
			actions.getByRole("button", { name: "Expand the ontology" }),
		).toBeInTheDocument();
		cleanup();

		// nothing recorded: no toolbar, so the empty state offers both
		renderAgentView({ nodes: [], links: [] });
		expect(screen.getByText("No dependencies yet")).toBeInTheDocument();
		expect(
			screen.queryByRole("group", { name: "Ontology actions" }),
		).not.toBeInTheDocument();
		expect(
			screen.getByRole("button", { name: "Sync Dependencies" }),
		).toBeInTheDocument();
		expect(
			screen.getByRole("button", { name: "Edit Dependencies" }),
		).toBeInTheDocument();
	});

	it("offers no Sync Dependencies to viewers", () => {
		renderAgentView({ canEdit: false });
		expect(
			screen.queryByRole("button", { name: "Sync Dependencies" }),
		).not.toBeInTheDocument();
	});

	it("tells nothing about a private item, and offers no request", () => {
		renderAgentView();
		const sheet = openNode("Private Resource");
		expect(
			within(sheet).getByRole("heading", { name: "Private Resource" }),
		).toBeInTheDocument();
		expect(
			within(sheet).getByText(/You can't see this database/),
		).toBeInTheDocument();
		expect(
			within(sheet).queryByRole("button", { name: /Request Access/ }),
		).not.toBeInTheDocument();
		expect(within(sheet).queryByRole("link", { name: /Open/ })).toBeNull();
	});

	it("walks to another item from the drawer", () => {
		renderAgentView();
		const sheet = openNode("Policies");
		fireEvent.click(
			within(sheet).getByRole("button", { name: /^Lineage/ }),
		);
		fireEvent.click(
			within(sheet).getByRole("button", { name: /Embedder/ }),
		);
		expect(
			within(screen.getByRole("complementary")).getByRole("heading", {
				name: "Embedder",
			}),
		).toBeInTheDocument();
	});

	it("requests one item with the pixel its kind takes", async () => {
		mocks.runPixel.mockResolvedValue({
			errors: [],
			pixelReturn: [{ output: "Requested", operationType: ["SUCCESS"] }],
		});
		const onRefresh = vi.fn();
		renderAgentView({ onRefresh });
		const sheet = openNode("Search");
		fireEvent.click(
			within(sheet).getByRole("button", { name: /Request Access/ }),
		);
		const dialog = await screen.findByRole("dialog", {
			name: "Request Access to Search",
		});
		fireEvent.click(
			within(dialog).getByRole("button", { name: "Request Access" }),
		);
		await waitFor(() => expect(onRefresh).toHaveBeenCalledOnce());
		const pixel: string = mocks.runPixel.mock.calls[0]?.[0];
		expect(pixel).toContain(
			'RequestProject(project=["skill-1"], permission=["READ_ONLY"]',
		);
	});

	it("keeps the dialog open with the reason when a request is refused", async () => {
		mocks.runPixel.mockResolvedValue({
			errors: ["Engine 'vector-1' is not requestable"],
			pixelReturn: [],
		});
		const onRefresh = vi.fn();
		renderAgentView({
			nodes: [
				{
					...VECTOR,
					discoverable: true,
					permission: undefined,
					accessSource: undefined,
				},
			],
			links: [link("agent-1", "vector-1", { role: "KNOWLEDGE" })],
			onRefresh,
		});
		// requests are made one item at a time, from the drawer or the menu
		expect(
			screen.queryByRole("button", { name: /Request Access \(/ }),
		).not.toBeInTheDocument();
		const sheet = openNode("Policies");
		fireEvent.click(
			within(sheet).getByRole("button", { name: /Request Access/ }),
		);
		const dialog = await screen.findByRole("dialog", {
			name: "Request Access to Policies",
		});
		fireEvent.click(
			within(dialog).getByRole("button", { name: "Request Access" }),
		);

		expect(
			await within(dialog).findByText(
				"Engine 'vector-1' is not requestable",
			),
		).toBeInTheDocument();
		expect(
			within(dialog).getByRole("button", { name: "Try Again" }),
		).toBeInTheDocument();
		expect(String(mocks.runPixel.mock.calls[0]?.[0])).toContain(
			'RequestEngine(engine=["vector-1"]',
		);
		fireEvent.click(within(dialog).getByRole("button", { name: "Cancel" }));
		expect(onRefresh).not.toHaveBeenCalled();
	});

	it("shows what uses it, and one node for the ones the user cannot view", () => {
		replyWith(NODES, LINKS);
		const shown = mocks.reply as { nodes: Reply[]; edges: Reply[] };
		mocks.reply = {
			root: "agent-1",
			nodes: [
				...shown.nodes,
				{
					id: "app-1",
					kind: "PROJECT",
					type: "CODE",
					name: "Portal",
					side: "DEPENDENTS",
					depth: 1,
					...HELD,
				},
				{
					id: "hidden-dependents",
					side: "DEPENDENTS",
					depth: 1,
					hiddenCount: 2,
				},
			],
			edges: [
				...shown.edges,
				link("app-1", "agent-1", {
					...MANUAL,
					name: "helpdesk",
					description: "Answers questions",
				}),
				link("hidden-dependents", "agent-1", { role: "HIDDEN" }),
			],
			hiddenCount: 2,
		};
		render(
			<MemoryRouter>
				<CatalogDependenciesView
					catalogId="agent-1"
					catalogName="Helpdesk"
					canEdit
				/>
			</MemoryRouter>,
		);
		const graph = screen.getByRole("list", { name: "Dependency graph" });
		expect(
			within(graph).getByRole("button", { name: "Portal" }),
		).toBeInTheDocument();
		const sheet = openNode("2 hidden items");
		expect(
			within(sheet).getByText(/2 items that use Helpdesk are hidden/),
		).toBeInTheDocument();
	});

	it("says why the dependencies could not be read, with Retry", () => {
		mocks.graphError = new Error("Timed out");
		renderAgentView();
		expect(
			screen.getByText("Failed to load dependencies: Timed out"),
		).toBeInTheDocument();
		fireEvent.click(screen.getByRole("button", { name: "Retry" }));
		expect(mocks.refreshGraph).toHaveBeenCalledOnce();
	});

	it("shows a placeholder until the first read arrives", () => {
		render(
			<MemoryRouter>
				<CatalogDependenciesView
					catalogId="agent-1"
					catalogName="Helpdesk"
					canEdit
				/>
			</MemoryRouter>,
		);
		expect(
			screen.getByRole("status", { name: "Loading dependencies" }),
		).toBeInTheDocument();
		expect(screen.queryByText("Ontology")).not.toBeInTheDocument();
	});

	it("says when there are no dependencies, and offers the edit", () => {
		mocks.reply = {
			root: "model-1",
			nodes: [{ ...MODEL, side: "ROOT", depth: 0 }],
			edges: [],
		};
		render(
			<MemoryRouter>
				<CatalogDependenciesView
					catalogId="model-1"
					catalogName="GPT"
					canEdit
				/>
			</MemoryRouter>,
		);
		expect(screen.getByText("No dependencies yet")).toBeInTheDocument();
		expect(
			screen.getByRole("button", { name: "Edit Dependencies" }),
		).toBeInTheDocument();
	});

	it("titles the tab at the size the other tabs title a section", () => {
		renderAgentView();
		const title = screen.getByRole("heading", {
			level: 4,
			name: "Ontology",
		});
		expect(title.className).toContain("text-xl");
		expect(title.className).toContain("font-medium");
		expect(title.className).not.toContain("text-base");
	});

	it("says what the tab shows in one short line", () => {
		renderAgentView();
		const intro = screen.getByText(
			"What this agent uses and what uses it. Right-click an item to traverse upstream or downstream.",
		);
		// it spans the page rather than a narrow column
		expect(intro.className).not.toContain("max-w-prose");
	});
});

describe("editing dependencies on the canvas", () => {
	const startEditing = () => {
		fireEvent.click(
			screen.getByRole("button", { name: "Edit Dependencies" }),
		);
	};

	/** The `dependencies` the last `SetCatalogDependencies` sent */
	const sentPayload = (): unknown => {
		const pixel: string = mocks.runPixel.mock.calls[0]?.[0];
		expect(pixel).toContain(
			'SetCatalogDependencies(catalogId="agent-1", dependencies=',
		);
		return JSON.parse(pixel.slice(pixel.indexOf("dependencies=") + 13, -2));
	};

	it("turns the canvas into a draft with the editing banner, and leaves it with nothing changed", () => {
		renderAgentView();
		startEditing();
		expect(screen.getByText("Editing Dependencies")).toBeInTheDocument();
		expect(
			screen.queryByRole("button", { name: "Edit Dependencies" }),
		).not.toBeInTheDocument();
		// Save waits for a change, and says so
		expect(saveButton()).toHaveAttribute("aria-disabled", "true");
		expect(saveButton()).toHaveAccessibleName("Save");
		expect(saveButton()).toHaveAccessibleDescription("No changes to save");
		expect(
			screen.queryByText("Save changes or they will be lost."),
		).not.toBeInTheDocument();
		// only the manual links can be removed
		expect(
			screen.getByRole("button", { name: "Remove Search" }),
		).toBeInTheDocument();
		expect(
			screen.queryByRole("button", { name: "Remove Policies" }),
		).not.toBeInTheDocument();
		fireEvent.click(screen.getByRole("button", { name: "Done" }));
		expect(
			screen.queryByText("Editing Dependencies"),
		).not.toBeInTheDocument();
		expect(screen.queryByRole("dialog")).not.toBeInTheDocument();
	});

	/** An engine the Add Dependencies dialog lists, by its name. */
	const option = (dialog: HTMLElement, name: string) =>
		within(
			within(dialog).getByRole("list", { name: "Matching engines" }),
		).getByRole("button", { name: new RegExp(name) });

	/** Opens a manual link's Edit Dependency dialog from its drawer. */
	const openLinkDialog = (name: string) => {
		const drawer = openNode(name);
		fireEvent.click(
			within(drawer).getByRole("button", { name: "Edit Dependency" }),
		);
		return screen.getByRole("dialog", { name: "Edit Dependency" });
	};

	it("describes a manual link in the Edit Dependency dialog and saves every manual link at once", async () => {
		mocks.runPixel.mockResolvedValue({ errors: [], pixelReturn: [] });
		const onRefresh = vi.fn();
		renderAgentView({
			links: [LINKS[0], LINKS[1], LINKS[3]] as Reply[],
			onRefresh,
		});
		startEditing();

		const dialog = openLinkDialog("Search");
		// a link is named after its target, so there is no name to type
		expect(
			within(dialog).queryByLabelText(/^Name/),
		).not.toBeInTheDocument();
		fireEvent.change(
			within(dialog).getByLabelText("Description of Search"),
			{ target: { value: "Finds sources" } },
		);
		fireEvent.click(
			within(dialog).getByRole("button", { name: "Update Dependency" }),
		);
		await waitFor(() =>
			expect(screen.queryByRole("dialog")).not.toBeInTheDocument(),
		);
		expect(screen.getByText("1 change")).toBeInTheDocument();
		fireEvent.click(saveButton());

		await waitFor(() => expect(onRefresh).toHaveBeenCalledOnce());
		expect(mocks.runPixel).toHaveBeenCalledOnce();
		// the automatic link to the model is kept by the backend, never sent
		expect(sentPayload()).toEqual([
			{
				id: "model-1",
				type: "MODEL",
				name: "Drafting",
				description: "Writes the first draft",
			},
			{
				id: "skill-1",
				type: "SKILL",
				description: "Finds sources",
			},
		]);
		expect(
			screen.queryByText("Editing Dependencies"),
		).not.toBeInTheDocument();
	});

	it("adds several dependencies at once, each named after its target and described, and shows them as any other", async () => {
		mocks.runPixel.mockResolvedValue({ errors: [], pixelReturn: [] });
		mocks.options = [
			{
				engine_id: "skill-1",
				engine_name: "Search",
				engine_type: "SKILL",
			},
			{
				engine_id: "db-2",
				engine_name: "Ledger",
				engine_type: "DATABASE",
				engine_user_permission: 2,
			},
			{
				engine_id: "db-3",
				engine_name: "drafting",
				engine_type: "DATABASE",
			},
		];
		renderAgentView({ links: [LINKS[1], LINKS[3]] as Reply[] });
		startEditing();
		fireEvent.click(screen.getByRole("button", { name: "Add Dependency" }));

		const dialog = screen.getByRole("dialog", { name: "Add Dependencies" });
		// nothing picked yet
		fireEvent.click(
			within(dialog).getByRole("button", { name: "Add Dependency" }),
		);
		expect(
			await within(dialog).findByText(
				"Pick at least one engine or project",
			),
		).toBeInTheDocument();
		// a target already linked is listed as Added, and cannot be picked
		expect(option(dialog, "Search")).toBeDisabled();
		fireEvent.click(option(dialog, "Ledger"));
		fireEvent.click(option(dialog, "drafting"));
		await waitFor(() =>
			expect(
				within(dialog).queryByText(
					"Pick at least one engine or project",
				),
			).not.toBeInTheDocument(),
		);
		expect(
			within(dialog).queryByLabelText(/^Name/),
		).not.toBeInTheDocument();
		// "Optional" is only a placeholder: drafting's description stays empty
		expect(
			within(dialog).getByLabelText("Description of drafting"),
		).toHaveAttribute("placeholder", "Optional");
		fireEvent.change(
			within(dialog).getByLabelText("Description of Ledger"),
			{ target: { value: " Journal entries " } },
		);
		fireEvent.click(
			within(dialog).getByRole("button", { name: "Add 2 Dependencies" }),
		);
		await waitFor(() =>
			expect(screen.queryByRole("dialog")).not.toBeInTheDocument(),
		);

		// drawn as any other dependency: nothing opens on its own, and its
		// drawer has the user's access and the same Edit and Remove
		expect(screen.getByTestId("node-db-2")).toBeInTheDocument();
		expect(screen.getByTestId("node-db-3")).toBeInTheDocument();
		expect(screen.queryByRole("complementary")).not.toBeInTheDocument();
		expect(screen.getByText("2 changes")).toBeInTheDocument();
		const drawer = openNode("Ledger");
		expect(within(drawer).getAllByText("Editor").length).toBeGreaterThan(0);
		expect(
			within(drawer).getByRole("button", { name: "Edit Dependency" }),
		).toBeInTheDocument();

		fireEvent.click(saveButton());
		await waitFor(() => expect(mocks.runPixel).toHaveBeenCalledOnce());
		// a name another link has is numbered
		expect(sentPayload()).toEqual([
			{
				id: "model-1",
				type: "MODEL",
				name: "Drafting",
				description: "Writes the first draft",
			},
			{ id: "skill-1", type: "SKILL" },
			{
				id: "db-2",
				type: "DATABASE",
				name: "Ledger",
				description: "Journal entries",
			},
			{ id: "db-3", type: "DATABASE", name: "drafting 2" },
		]);
	});

	it("removes a link until it is undone, and keeps a private one by its id", async () => {
		mocks.runPixel.mockResolvedValue({ errors: [], pixelReturn: [] });
		renderAgentView({
			links: [LINKS[3], LINKS[4]] as Reply[],
		});
		startEditing();

		fireEvent.click(screen.getByRole("button", { name: "Remove Search" }));
		expect(screen.getByText("1 change")).toBeInTheDocument();
		fireEvent.click(screen.getByRole("button", { name: "Undo Search" }));
		expect(screen.queryByText("1 change")).not.toBeInTheDocument();

		fireEvent.click(screen.getByRole("button", { name: "Remove Search" }));
		fireEvent.click(saveButton());
		await waitFor(() => expect(mocks.runPixel).toHaveBeenCalledOnce());
		expect(sentPayload()).toEqual([{ id: "db-1", type: "DATABASE" }]);
	});

	it("keeps the draft and shows why when the save is refused", async () => {
		mocks.runPixel.mockResolvedValue({
			errors: ["The dependencies could not be saved"],
			pixelReturn: [],
		});
		const onRefresh = vi.fn();
		renderAgentView({
			links: [LINKS[3]] as Reply[],
			onRefresh,
		});
		startEditing();

		const dialog = openLinkDialog("Search");
		fireEvent.change(
			within(dialog).getByLabelText("Description of Search"),
			{ target: { value: "Finds sources" } },
		);
		fireEvent.click(
			within(dialog).getByRole("button", { name: "Update Dependency" }),
		);
		await waitFor(() =>
			expect(screen.queryByRole("dialog")).not.toBeInTheDocument(),
		);
		fireEvent.click(saveButton());

		expect(
			await screen.findByText("The dependencies could not be saved"),
		).toBeInTheDocument();
		expect(screen.getByText("Editing Dependencies")).toBeInTheDocument();
		fireEvent.click(
			within(screen.getByRole("complementary")).getByRole("button", {
				name: "Edit Dependency",
			}),
		);
		expect(
			within(
				screen.getByRole("dialog", { name: "Edit Dependency" }),
			).getByLabelText("Description of Search"),
		).toHaveValue("Finds sources");
		expect(onRefresh).not.toHaveBeenCalled();
	});

	it("closes Add Dependencies on Escape in the expanded view, and stays expanded", async () => {
		renderAgentView();
		startEditing();
		fireEvent.click(
			screen.getByRole("button", { name: "Expand the ontology" }),
		);
		const expanded = screen.getByRole("dialog", {
			name: "Helpdesk's Ontology",
		});
		fireEvent.click(
			within(expanded).getByRole("button", { name: "Add Dependency" }),
		);
		const search = within(
			screen.getByRole("dialog", { name: "Add Dependencies" }),
		).getByRole("searchbox", { name: "Engines to Add" });
		fireEvent.keyDown(search, { key: "Escape" });
		await waitFor(() =>
			expect(
				screen.queryByRole("dialog", { name: "Add Dependencies" }),
			).not.toBeInTheDocument(),
		);
		expect(
			screen.getByRole("dialog", { name: "Helpdesk's Ontology" }),
		).toBeInTheDocument();
		expect(screen.getByText("Editing Dependencies")).toBeInTheDocument();
	});

	it("reminds to save while changes wait, and Reset drops them and keeps editing", () => {
		renderAgentView({ links: [LINKS[3]] as Reply[] });
		startEditing();
		fireEvent.click(screen.getByRole("button", { name: "Remove Search" }));

		// the count names each change, for its tooltip and screen readers
		expect(
			screen.getByRole("button", { name: "1 change: Removed Search" }),
		).toBeInTheDocument();

		expect(
			screen.getByText("Save changes or they will be lost."),
		).toBeInTheDocument();
		expect(saveButton()).toHaveAttribute("aria-disabled", "false");
		expect(saveButton()).toHaveAccessibleDescription(
			"Save changes to the dependencies",
		);

		fireEvent.click(
			screen.getByTestId("catalogDependenciesView-reset-btn"),
		);
		expect(screen.queryByText("1 change")).not.toBeInTheDocument();
		expect(
			screen.queryByText("Save changes or they will be lost."),
		).not.toBeInTheDocument();
		expect(
			screen.queryByTestId("catalogDependenciesView-reset-btn"),
		).not.toBeInTheDocument();
		expect(screen.getByText("Editing Dependencies")).toBeInTheDocument();
		expect(saveButton()).toHaveAttribute("aria-disabled", "true");
	});

	it("saves from the expanded view's toolbar", async () => {
		mocks.runPixel.mockResolvedValue({ errors: [], pixelReturn: [] });
		renderAgentView({
			links: [LINKS[3], LINKS[4]] as Reply[],
		});
		startEditing();
		fireEvent.click(
			screen.getByRole("button", { name: "Expand the ontology" }),
		);
		const expanded = screen.getByRole("dialog", {
			name: "Helpdesk's Ontology",
		});
		fireEvent.click(
			within(expanded).getByRole("button", { name: "Remove Search" }),
		);
		fireEvent.click(
			within(expanded).getByTestId("catalogDependenciesView-save-btn"),
		);
		await waitFor(() => expect(mocks.runPixel).toHaveBeenCalledOnce());
		expect(sentPayload()).toEqual([{ id: "db-1", type: "DATABASE" }]);
	});

	it("picks several targets into the list below, and unpicks one from the list or with its Remove", () => {
		mocks.options = [
			{
				engine_id: "db-2",
				engine_name: "Ledger",
				engine_type: "DATABASE",
			},
			{
				engine_id: "db-3",
				engine_name: "Payroll",
				engine_type: "DATABASE",
			},
		];
		renderAgentView({ links: [LINKS[3]] as Reply[] });
		startEditing();
		fireEvent.click(screen.getByRole("button", { name: "Add Dependency" }));
		const dialog = screen.getByRole("dialog", { name: "Add Dependencies" });
		const toAdd = within(dialog).getByRole("region", {
			name: /^Dependencies to Add/,
		});
		expect(
			within(toAdd).getByText("Nothing picked yet"),
		).toBeInTheDocument();

		fireEvent.click(option(dialog, "Ledger"));
		fireEvent.click(option(dialog, "Payroll"));
		expect(option(dialog, "Ledger")).toHaveAttribute(
			"aria-pressed",
			"true",
		);
		expect(toAdd).toHaveAccessibleName("Dependencies to Add (2)");
		expect(within(toAdd).getAllByRole("listitem")).toHaveLength(2);
		// each with its type
		expect(within(toAdd).getAllByText("Database")).toHaveLength(2);
		expect(
			within(dialog).getByRole("button", { name: "Add 2 Dependencies" }),
		).toBeInTheDocument();

		// picking one again unpicks it
		fireEvent.click(option(dialog, "Ledger"));
		expect(option(dialog, "Ledger")).toHaveAttribute(
			"aria-pressed",
			"false",
		);
		expect(toAdd).toHaveAccessibleName("Dependencies to Add (1)");
		// and so does its Remove
		fireEvent.click(
			within(toAdd).getByRole("button", {
				name: "Remove Payroll from the list",
			}),
		);
		expect(
			within(toAdd).getByText("Nothing picked yet"),
		).toBeInTheDocument();
		expect(option(dialog, "Payroll")).toHaveAttribute(
			"aria-pressed",
			"false",
		);
		expect(
			within(dialog).getByRole("button", { name: "Add Dependency" }),
		).toBeInTheDocument();
	});

	it("marks saved links whose names clash, and keeps them from being saved until one is renamed", async () => {
		renderAgentView({
			links: [
				LINKS[1],
				link("agent-1", "skill-1", { ...MANUAL, name: " drafting " }),
			] as Reply[],
		});
		startEditing();
		let dialog = openLinkDialog("Search");
		fireEvent.change(
			within(dialog).getByLabelText("Description of Search"),
			{ target: { value: "Finds sources" } },
		);
		fireEvent.click(
			within(dialog).getByRole("button", { name: "Update Dependency" }),
		);
		// the dialog keeps the name another link has, with why, inline
		expect(
			await within(dialog).findByText("name.taken"),
		).toBeInTheDocument();
		fireEvent.click(within(dialog).getByRole("button", { name: "Cancel" }));
		await waitFor(() =>
			expect(screen.queryByRole("dialog")).not.toBeInTheDocument(),
		);

		// the draft marks both links, and says so above the canvas
		expect(screen.getByText('problems {"count":2}')).toBeInTheDocument();
		expect(
			within(screen.getByRole("complementary")).getByText(
				"Another dependency already has this name",
			),
		).toBeInTheDocument();

		dialog = openLinkDialog("Search");
		fireEvent.change(
			within(dialog).getByLabelText('name.labelFor {"target":"Search"}'),
			{ target: { value: "Search" } },
		);
		fireEvent.click(
			within(dialog).getByRole("button", { name: "Update Dependency" }),
		);
		await waitFor(() =>
			expect(screen.queryByRole("dialog")).not.toBeInTheDocument(),
		);
		expect(screen.queryByText('problems {"count":2}')).toBeNull();
		await waitFor(() =>
			expect(saveButton()).toHaveAttribute("aria-disabled", "false"),
		);
	});

	it("asks before discarding changes", () => {
		renderAgentView({ links: [LINKS[3]] as Reply[] });
		startEditing();
		fireEvent.click(screen.getByRole("button", { name: "Remove Search" }));
		fireEvent.click(screen.getByRole("button", { name: "Done" }));

		const dialog = screen.getByRole("dialog", { name: "Discard Changes?" });
		fireEvent.click(
			within(dialog).getByRole("button", { name: "Keep Changes" }),
		);
		expect(screen.getByText("1 change")).toBeInTheDocument();

		fireEvent.click(screen.getByRole("button", { name: "Done" }));
		fireEvent.click(
			within(
				screen.getByRole("dialog", { name: "Discard Changes?" }),
			).getByRole("button", { name: /Discard/ }),
		);
		expect(
			screen.queryByText("Editing Dependencies"),
		).not.toBeInTheDocument();
		expect(
			screen.queryByRole("button", { name: "Remove Search" }),
		).not.toBeInTheDocument();
	});
});

describe("ProjectCatalogDependenciesPage", () => {
	const renderPage = (type: Project["project_type"], permission: Role) => {
		mocks.project.project_type = type;
		mocks.project.permission = permission;
		mocks.reply = {
			root: "owner-1",
			nodes: [
				{
					id: "owner-1",
					kind: "PROJECT",
					type,
					name: "Owner",
					side: "ROOT",
					depth: 0,
					permission: 1,
					accessSource: "DIRECT",
				},
			],
			edges: [],
		};
		render(
			<MemoryRouter>
				<ProjectCatalogDependenciesPage />
			</MemoryRouter>,
		);
	};

	it.each<Project["project_type"]>([
		"CODE",
		"SKILL",
		"NOTEBOOK",
		"AUTOMATION",
	])("lets editors edit a %s's dependencies", (type) => {
		renderPage(type, "EDIT");
		expect(
			screen.getByRole("button", { name: "Edit Dependencies" }),
		).toBeInTheDocument();
	});

	it.each<[Project["project_type"], string]>([
		["BLOCKS", "Variables tab"],
		["WORKSPACE", "MCP and Skills settings"],
	])("keeps a %s read-only with a hint", (type, hint) => {
		renderPage(type, "OWNER");
		expect(
			screen.queryByRole("button", { name: "Edit Dependencies" }),
		).not.toBeInTheDocument();
		expect(
			screen.getByRole("button", { name: new RegExp(hint) }),
		).toBeInTheDocument();
	});

	it("lets an agent's editors sync, though its manual dependencies are set elsewhere", () => {
		renderPage("WORKSPACE", "EDIT");
		expect(
			screen.queryByRole("button", { name: "Edit Dependencies" }),
		).not.toBeInTheDocument();
		expect(
			screen.getByRole("button", { name: "Sync Dependencies" }),
		).toBeInTheDocument();
	});

	it.each<Project["project_type"]>(["SKILL", "NOTEBOOK"])(
		"offers no Sync Dependencies for a %s, whose configuration records none",
		(type) => {
			renderPage(type, "OWNER");
			expect(
				screen.queryByRole("button", { name: "Sync Dependencies" }),
			).not.toBeInTheDocument();
		},
	);

	it("tells editors how to edit", () => {
		renderPage("CODE", "OWNER");
		expect(
			screen.getByRole("button", {
				name: "Add or remove dependencies using the edit button",
			}),
		).toBeInTheDocument();
	});

	it("keeps viewers read-only", () => {
		renderPage("CODE", "READ_ONLY");
		expect(
			screen.queryByRole("button", { name: "Edit Dependencies" }),
		).not.toBeInTheDocument();
	});

	it("reads the project again after a save", async () => {
		mocks.runPixel.mockResolvedValue({ errors: [], pixelReturn: [] });
		mocks.options = [
			{
				engine_id: "db-2",
				engine_name: "Ledger",
				engine_type: "DATABASE",
			},
		];
		renderPage("CODE", "OWNER");
		fireEvent.click(
			screen.getByRole("button", { name: "Edit Dependencies" }),
		);
		fireEvent.click(screen.getByRole("button", { name: "Add Dependency" }));
		const dialog = screen.getByRole("dialog", { name: "Add Dependencies" });
		fireEvent.click(within(dialog).getByRole("button", { name: /Ledger/ }));
		fireEvent.click(
			within(dialog).getByRole("button", { name: "Add Dependency" }),
		);
		await waitFor(() =>
			expect(screen.queryByRole("dialog")).not.toBeInTheDocument(),
		);
		fireEvent.click(saveButton());

		await waitFor(() =>
			expect(mocks.refreshProject).toHaveBeenCalledOnce(),
		);
		expect(mocks.refreshGraph).toHaveBeenCalledOnce();
	});
});
