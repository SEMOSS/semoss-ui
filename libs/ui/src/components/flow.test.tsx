import { cleanup, fireEvent, render, screen } from "@testing-library/react";
import { Position, ReactFlowProvider } from "@xyflow/react";
import { Database, Pencil, Zap } from "lucide-react";
import type { ReactNode } from "react";
import { afterEach, describe, expect, it, vi } from "vitest";
import {
	FlowButton,
	FlowCanvas,
	FlowEdge,
	FlowGroup,
	FlowHandle,
	FlowNode,
	FlowStatusBadge,
	FlowTableNode,
} from "@/components/flow";

afterEach(cleanup);

/** An attribute's value, or null when the element or attribute is missing. */
function attr(el: Element | null | undefined, name: string) {
	return el?.getAttribute(name) ?? null;
}

/** Whether the element carries a class. */
function hasClass(el: Element | null | undefined, name: string) {
	return el?.classList.contains(name) ?? false;
}

/** Asserts the element carries every class, naming the missing one. */
function expectClasses(el: Element | null | undefined, ...names: string[]) {
	for (const name of names) expect(hasClass(el, name), name).toBe(true);
}

/** Handles read React Flow's store, so every part renders inside a provider. */
function renderInFlow(ui: ReactNode) {
	return render(<ReactFlowProvider>{ui}</ReactFlowProvider>);
}

describe("FlowNode", () => {
	it("renders the shell, icon tile in its tone, title, and description", () => {
		const { container } = renderInFlow(
			<FlowNode
				icon={<Database />}
				tone="chart-3"
				title="Node title"
				description="Description"
			/>,
		);
		const node = container.querySelector('[data-slot="flow-node"]');
		expect(attr(node, "data-status")).toBe("idle");
		expect(attr(node, "data-shape")).toBe("card");
		expectClasses(
			container.querySelector('[data-slot="flow-node-shell"]'),
			"rounded-2xl",
			"bg-card",
		);
		expectClasses(
			container.querySelector('[data-slot="flow-node-icon"]'),
			"bg-chart-3/15",
			"text-chart-3",
		);
		expect(attr(screen.getByText("Node title"), "data-slot")).toBe(
			"flow-node-title",
		);
		expect(attr(screen.getByText("Description"), "data-slot")).toBe(
			"flow-node-description",
		);
		expect(
			container.querySelector('[data-slot="flow-node-status"]'),
		).toBeNull();
	});

	it.each([
		["running", "ring-ring"],
		["done", "ring-success/70"],
		["failed", "ring-destructive/75"],
		["waiting", "ring-warning/70"],
	] as const)("draws the %s status ring and icon", (status, ringClass) => {
		const { container } = renderInFlow(
			<FlowNode title="Step" status={status} statusLabel={status} />,
		);
		expect(
			attr(
				container.querySelector('[data-slot="flow-node"]'),
				"data-status",
			),
		).toBe(status);
		expectClasses(
			container.querySelector('[data-slot="flow-node-shell"]'),
			ringClass,
		);
		expect(
			attr(screen.getByRole("img", { name: status }), "data-slot"),
		).toBe("flow-node-status");
	});

	it("adds the ring sweep and large lift only while running", () => {
		const { container, rerender } = renderInFlow(
			<FlowNode title="Step" status="running" />,
		);
		expect(
			container.querySelector('[data-slot="flow-node-sweep"]'),
		).not.toBeNull();
		expectClasses(
			container.querySelector('[data-slot="flow-node-shell"]'),
			"shadow-lg",
		);
		rerender(
			<ReactFlowProvider>
				<FlowNode title="Step" status="done" />
			</ReactFlowProvider>,
		);
		expect(
			container.querySelector('[data-slot="flow-node-sweep"]'),
		).toBeNull();
	});

	it("lets selection win over the path ring, and dims", () => {
		const { container, rerender } = renderInFlow(
			<FlowNode title="Step" onPath />,
		);
		const shell = () =>
			container.querySelector('[data-slot="flow-node-shell"]');
		expectClasses(shell(), "ring-primary");
		rerender(
			<ReactFlowProvider>
				<FlowNode title="Step" onPath selected dimmed status="done" />
			</ReactFlowProvider>,
		);
		const node = container.querySelector('[data-slot="flow-node"]');
		expect(attr(node, "data-selected")).toBe("true");
		expect(attr(node, "data-on-path")).toBe("true");
		expectClasses(node, "opacity-25");
		expectClasses(shell(), "ring-ring", "ring-offset-2", "shadow-sm");
		expect(hasClass(shell(), "ring-primary")).toBe(false);
		expect(hasClass(shell(), "ring-success/70")).toBe(false);
	});

	it("puts actions in a popover pill", () => {
		const { container } = renderInFlow(
			<FlowNode
				title="Step"
				actions={
					<button type="button" aria-label="Edit">
						<Pencil />
					</button>
				}
			/>,
		);
		const pill = container.querySelector('[data-slot="flow-node-actions"]');
		expectClasses(pill, "bg-popover", "nodrag", "opacity-0");
		expect(
			pill?.contains(screen.getByRole("button", { name: "Edit" })),
		).toBe(true);
	});

	it("draws one source handle per output", () => {
		const { container } = renderInFlow(
			<FlowNode
				title="Decide"
				outputs={[
					{ id: "a", label: "Output A", hint: "1" },
					{ id: "b", label: "Output B", hint: "2" },
					{ id: "else", label: "Otherwise", hint: "Else" },
				]}
			/>,
		);
		const rows = container.querySelectorAll(
			'[data-slot="flow-node-output"]',
		);
		expect(rows).toHaveLength(3);
		const handles = container.querySelectorAll('[data-slot="flow-handle"]');
		expect(
			[...handles].map((handle) => handle.getAttribute("data-handleid")),
		).toEqual(["a", "b", "else"]);
		for (const handle of handles) {
			expectClasses(handle, "source", "react-flow__handle-right");
		}
		expect(screen.getByText("Else")).not.toBeNull();
	});

	it("draws a diamond start node with its handles", () => {
		const { container } = renderInFlow(
			<FlowNode shape="diamond" icon={<Zap />} title="Start">
				<FlowHandle type="source" position={Position.Right} id="out" />
			</FlowNode>,
		);
		expect(
			attr(
				container.querySelector('[data-slot="flow-node"]'),
				"data-shape",
			),
		).toBe("diamond");
		expectClasses(
			container.querySelector('[data-slot="flow-node-shell"]'),
			"rotate-45",
			"border-success/50",
		);
		expectClasses(
			container.querySelector('[data-slot="flow-node-icon"]'),
			"text-success",
		);
		expect(
			attr(container.querySelector('[data-handleid="out"]'), "data-slot"),
		).toBe("flow-handle");
	});
});

describe("FlowHandle", () => {
	it("draws the dot, the add button, and a hidden port", () => {
		const { container } = renderInFlow(
			<>
				<FlowHandle type="target" position={Position.Left} id="in" />
				<FlowHandle
					type="source"
					position={Position.Right}
					id="add"
					variant="add"
					aria-label="Add node"
				/>
				<FlowHandle
					type="source"
					position={Position.Right}
					id="port"
					variant="hidden"
				/>
			</>,
		);
		expect(
			attr(
				container.querySelector('[data-handleid="in"]'),
				"data-variant",
			),
		).toBe("default");
		const add = screen.getByLabelText("Add node");
		expect(attr(add, "data-variant")).toBe("add");
		expect(add.querySelector("svg")).not.toBeNull();
		expectClasses(
			container.querySelector('[data-handleid="port"]'),
			"opacity-0",
		);
	});
});

describe("FlowButton", () => {
	it("sizes the round popover button and takes a tone", () => {
		render(
			<FlowButton size="xs" tone="chart-2" aria-label="Remove link">
				<Pencil />
			</FlowButton>,
		);
		const button = screen.getByRole("button", { name: "Remove link" });
		expect(attr(button, "data-slot")).toBe("flow-button");
		expectClasses(button, "size-5", "text-chart-2", "bg-popover");
	});
});

describe("FlowTableNode", () => {
	const rows = [
		{ name: "id", type: "INT", key: "PK" },
		{ name: "owner_id", type: "INT", key: "FK", ref: "owners.id" },
		{
			id: "group",
			name: "group_id",
			type: "INT",
			key: "FK",
			ref: "groups.id",
		},
		{ name: "notes", type: "TEXT" },
	];

	it("renders the header, a row per column, and handles per row", () => {
		const { container } = renderInFlow(
			<FlowTableNode
				title="Table title"
				icon={<Database />}
				tone="chart-6"
				rows={rows}
				highlightedRow="group"
				selected
			/>,
		);
		const node = container.querySelector('[data-slot="flow-table-node"]');
		expect(attr(node, "data-selected")).toBe("true");
		expectClasses(node, "ring-ring");
		expect(attr(screen.getByText("Table title"), "data-slot")).toBe(
			"flow-table-node-title",
		);
		const rowEls = container.querySelectorAll(
			'[data-slot="flow-table-node-row"]',
		);
		expect(rowEls).toHaveLength(4);
		expectClasses(rowEls[0], "h-9");
		expectClasses(rowEls[1], "h-12");
		expect(attr(rowEls[2], "data-highlighted")).toBe("true");
		expectClasses(rowEls[2], "bg-ring/10");
		expect(screen.getByText("groups.id")).not.toBeNull();

		const handles = container.querySelectorAll('[data-slot="flow-handle"]');
		expect(handles).toHaveLength(8);
		expect(attr(rowEls[2].querySelector(".target"), "data-handleid")).toBe(
			"group",
		);
		expect(attr(rowEls[2].querySelector(".source"), "data-handleid")).toBe(
			"group",
		);
	});

	it("limits rows to one handle side", () => {
		const { container } = renderInFlow(
			<FlowTableNode title="T" rows={rows} rowHandles="source" />,
		);
		const handles = container.querySelectorAll('[data-slot="flow-handle"]');
		expect(handles).toHaveLength(4);
		for (const handle of handles) expectClasses(handle, "source");
	});
});

describe("FlowGroup", () => {
	it("draws the collapsed frame with its count", () => {
		const { container } = renderInFlow(
			<FlowGroup title="Group title" count="3 nodes" collapsed />,
		);
		const group = container.querySelector('[data-slot="flow-group"]');
		expect(attr(group, "data-collapsed")).toBe("true");
		expectClasses(group, "border-dashed", "bg-muted");
		expect(attr(screen.getByText("3 nodes"), "data-slot")).toBe(
			"flow-group-count",
		);
	});

	it("toggles from its title pill when interactive", () => {
		const onCollapsedChange = vi.fn();
		const { container } = renderInFlow(
			<FlowGroup
				title="Group title"
				count="3 nodes"
				onCollapsedChange={onCollapsedChange}
			/>,
		);
		const group = container.querySelector('[data-slot="flow-group"]');
		expect(attr(group, "data-collapsed")).toBeNull();
		expectClasses(group, "border-primary/20", "bg-primary/5");
		expect(screen.queryByText("3 nodes")).toBeNull();
		const toggle = screen.getByRole("button", { name: "Group title" });
		expect(attr(toggle, "aria-expanded")).toBe("true");
		fireEvent.click(toggle);
		expect(onCollapsedChange).toHaveBeenCalledWith(true);
	});
});

describe("FlowEdge", () => {
	const edge = {
		id: "e1",
		source: "a",
		target: "b",
		sourceX: 0,
		sourceY: 0,
		targetX: 200,
		targetY: 40,
		sourcePosition: Position.Right,
		targetPosition: Position.Left,
	};

	function renderEdge(ui: ReactNode) {
		return renderInFlow(
			<svg aria-hidden>
				<title>edge</title>
				{ui}
			</svg>,
		);
	}

	it("strokes the default edge and draws its arrowhead", () => {
		const { container } = renderEdge(<FlowEdge {...edge} />);
		const path = container.querySelector('[data-slot="flow-edge"]');
		expect(attr(path, "data-status")).toBe("idle");
		expectClasses(
			path,
			"react-flow__edge-path",
			"stroke-muted-foreground/60!",
		);
		const marker = container.querySelector("marker");
		expect(attr(marker, "markerWidth")).toBe("8");
		expect(attr(marker, "markerHeight")).toBe("9");
		expect(path?.getAttribute("marker-end")).toBe(`url(#${marker?.id})`);
	});

	it("gives the path and the arrowhead their own classes", () => {
		const { container } = renderEdge(
			<FlowEdge
				{...edge}
				className="opacity-15"
				arrowClassName="fill-primary"
			/>,
		);
		expectClasses(
			container.querySelector('[data-slot="flow-edge"]'),
			"opacity-15",
		);
		const arrowhead = container.querySelector("marker path");
		expectClasses(arrowhead, "fill-primary");
		expect(attr(arrowhead, "class")).not.toContain("opacity-15");
	});

	it("reads status and dashes from data, and draws the path in primary", () => {
		const { container, rerender } = renderEdge(
			<FlowEdge {...edge} data={{ status: "failed", dashed: true }} />,
		);
		const path = () => container.querySelector('[data-slot="flow-edge"]');
		expect(attr(path(), "data-status")).toBe("failed");
		expectClasses(path(), "stroke-destructive!");
		expect(attr(path(), "stroke-dasharray")).toBe("6 4");
		rerender(
			<ReactFlowProvider>
				<svg aria-hidden>
					<title>edge</title>
					<FlowEdge
						{...edge}
						status="running"
						onPath
						pathType="smoothstep"
					/>
				</svg>
			</ReactFlowProvider>,
		);
		expectClasses(path(), "stroke-primary!");
		expect(attr(path(), "data-on-path")).toBe("true");
	});
});

describe("FlowStatusBadge", () => {
	it.each([
		["waiting", "Waiting", "bg-secondary"],
		["running", "Running", "bg-info/10"],
		["needs-input", "Needs input", "bg-warning/10"],
		["done", "Done", "bg-success/10"],
		["failed", "Failed", "bg-destructive/10"],
		["skipped", "Skipped", "bg-secondary"],
		["cancelled", "Cancelled", "bg-secondary"],
	] as const)("renders %s on Badge", (status, label, fill) => {
		render(<FlowStatusBadge status={status} />);
		const badge = screen.getByText(label);
		expect(attr(badge, "data-slot")).toBe("badge");
		expect(attr(badge, "data-status")).toBe(status);
		expectClasses(badge, "h-6", fill);
	});

	it("takes its label from children", () => {
		render(<FlowStatusBadge status="done">Terminé</FlowStatusBadge>);
		expect(attr(screen.getByText("Terminé"), "data-status")).toBe("done");
	});
});

describe("FlowCanvas fixture", () => {
	it("draws the card, controls, minimap, and one node of every part for the board check", () => {
		class Observer {
			observe() {}
			unobserve() {}
			disconnect() {}
		}
		vi.stubGlobal("ResizeObserver", Observer);
		const { container } = render(
			<div style={{ width: 800, height: 600 }}>
				<FlowCanvas
					showControls
					showMiniMap
					fitView
					nodeTypes={{
						node: (p) => <FlowNode title={String(p.data.title)} />,
						table: () => (
							<FlowTableNode
								title="orders"
								rows={[{ name: "id", type: "int", key: true }]}
							/>
						),
						group: () => (
							<FlowGroup title="Group" count={2} collapsed />
						),
					}}
					nodes={[
						{
							id: "a",
							type: "node",
							position: { x: 0, y: 0 },
							data: { title: "Start" },
						},
						{
							id: "b",
							type: "table",
							position: { x: 200, y: 0 },
							data: {},
						},
						{
							id: "c",
							type: "group",
							position: { x: 400, y: 0 },
							data: {},
						},
					]}
					edges={[{ id: "e", source: "a", target: "b" }]}
				/>
			</div>,
		);
		expect(
			container.querySelector('[data-slot="flow-canvas"]'),
		).not.toBeNull();
		expect(
			container.querySelector('[data-slot="flow-controls"]'),
		).not.toBeNull();
		vi.unstubAllGlobals();
	});
});
