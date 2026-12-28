/**
 * xyflow's structural stylesheet, imported here rather than in globals.css so only apps that
 * render a flow load it: the lib build keeps `@xyflow/react` external, so this import stays a bare
 * specifier in `dist/components/flow.mjs` and the app's bundler resolves it. `base.css` (not
 * `style.css`) carries only layout (positioning, panes, handle placement); `style.css` adds a
 * default theme of colours, borders, and controls that would fight the token classes below.
 * xyflow's rules are unlayered and so beat Tailwind's layered utilities, which is why the few
 * properties both set (handle size and fill, edge stroke, minimap fill, panel margin) carry `!`.
 */
import "@xyflow/react/dist/base.css";
import { Button as ButtonPrimitive } from "@base-ui/react/button";
import {
	BaseEdge,
	type Edge,
	EdgeLabelRenderer,
	type EdgeProps,
	getBezierPath,
	getSmoothStepPath,
	getStraightPath,
	Handle,
	type HandleProps,
	MiniMap,
	type MiniMapProps,
	type Node,
	Panel,
	type PanelPosition,
	Position,
	ReactFlow,
	type ReactFlowProps,
	type ReactFlowState,
	useReactFlow,
	useStore,
} from "@xyflow/react";
import { cva, type VariantProps } from "class-variance-authority";
import {
	ChevronDown,
	ChevronRight,
	CircleCheck,
	CircleX,
	Clock,
	Loader,
	Maximize,
	Minus,
	Plus,
} from "lucide-react";
import { type ComponentProps, type ReactNode, useId } from "react";
import { Badge } from "@/components/badge";
import { Button } from "@/components/button";
import { surfaceVariants } from "@/components/surface";
import {
	type ChartTone,
	chartToneText,
	chartToneTile,
} from "@/lib/chart-tone-classes";
import { focusRing } from "@/lib/recipes";
import { cn } from "@/lib/utils";

/** A chart slot a flow part takes its colour from; each app maps its own categories to tones. */
type FlowTone = ChartTone;

/** The run state a node or edge draws: a ring or stroke in the status colour. */
type FlowStatus = "idle" | "running" | "done" | "failed" | "waiting";

/** The icon tile: the tone at 15% behind the tone's colour, or muted with no tone. */
function toneTile(tone: FlowTone | undefined): string {
	return tone ? chartToneTile[tone] : "bg-muted text-muted-foreground";
}

/** A node's icon tile; the caller adds the size and the tone. */
const ICON_TILE =
	"inline-flex shrink-0 items-center justify-center rounded-xl [&_svg:not([class*='size-'])]:size-4";

/** The selected ring: the `sm` lift and a 2px `ring` set 2px off the node, like keyboard focus. */
const SELECTED_RING =
	"shadow-sm ring-2 ring-ring ring-offset-2 ring-offset-background";

/** The ring for a node on the path to the selection: the `sm` lift and a 2px `primary` ring. */
const PATH_RING = "shadow-sm ring-2 ring-primary";

/* -------------------------------------------------------------------------------------------------
 * Canvas, controls, minimap
 * -----------------------------------------------------------------------------------------------*/

/** Props for {@link FlowCanvas}: every React Flow prop, plus the board's optional chrome. */
type FlowCanvasProps<
	NodeType extends Node = Node,
	EdgeType extends Edge = Edge,
> = ReactFlowProps<NodeType, EdgeType> & {
	/** Draws {@link FlowControls} (zoom out, zoom in, zoom to fit) at the bottom left. */
	showControls?: boolean;
	/** Draws {@link FlowMiniMap} at the bottom right. */
	showMiniMap?: boolean;
	/** Classes for the React Flow root inside the card; `className` styles the card. */
	flowClassName?: string;
};

/**
 * The workbench card a graph draws on: card fill, blur, and `edge` border at a 24px radius, flat
 * (no lift) and with no dot grid. Passes every React Flow prop through; `className` sizes the card.
 */
function FlowCanvas<
	NodeType extends Node = Node,
	EdgeType extends Edge = Edge,
>({
	className,
	flowClassName,
	showControls = false,
	showMiniMap = false,
	children,
	...props
}: FlowCanvasProps<NodeType, EdgeType>) {
	return (
		<div
			data-slot="flow-canvas"
			className={cn(
				surfaceVariants({ material: "card" }),
				"relative size-full min-h-0 overflow-hidden rounded-3xl shadow-none",
				className,
			)}
		>
			<ReactFlow<NodeType, EdgeType>
				// xyflow paints its own background (near-black in its dark mode); the card is the
				// background, and a connection being drawn uses the focus colour.
				className={cn(
					"[--xy-background-color:transparent] [--xy-connectionline-stroke-width:2] [--xy-connectionline-stroke:var(--color-ring)]",
					flowClassName,
				)}
				{...props}
			>
				{showControls ? <FlowControls /> : null}
				{showMiniMap ? <FlowMiniMap /> : null}
				{children}
			</ReactFlow>
		</div>
	);
}

/** Props for {@link FlowControls}. */
interface FlowControlsProps extends Omit<ComponentProps<"div">, "children"> {
	/** Where the pill sits on the canvas. */
	position?: PanelPosition;
	/** The zoom out button's name. */
	zoomOutLabel?: string;
	/** The zoom in button's name. */
	zoomInLabel?: string;
	/** The zoom to fit button's name. */
	fitViewLabel?: string;
	/** Extra buttons after the zoom buttons, such as pan arrows; use `Button` ghost `icon-sm`. */
	children?: ReactNode;
}

const atMinZoom = (state: ReactFlowState) =>
	state.transform[2] <= state.minZoom;
const atMaxZoom = (state: ReactFlowState) =>
	state.transform[2] >= state.maxZoom;

/**
 * The canvas's zoom pill: a `control` pill (2px padding, 4px gap, `sm` lift) with 28px ghost
 * buttons for zoom out, zoom in, and zoom to fit. Render inside a {@link FlowCanvas} (or any React Flow).
 */
function FlowControls({
	position = "bottom-left",
	zoomOutLabel = "Zoom out",
	zoomInLabel = "Zoom in",
	fitViewLabel = "Zoom to fit",
	className,
	children,
	...props
}: FlowControlsProps) {
	const { zoomIn, zoomOut, fitView } = useReactFlow();
	const atMin = useStore(atMinZoom);
	const atMax = useStore(atMaxZoom);
	return (
		<Panel
			data-slot="flow-controls"
			position={position}
			className={cn(
				surfaceVariants({ material: "control" }),
				"m-3! flex items-center gap-1 rounded-full p-0.5 shadow-sm",
				className,
			)}
			{...props}
		>
			<Button
				variant="ghost"
				size="icon-sm"
				aria-label={zoomOutLabel}
				title={zoomOutLabel}
				disabled={atMin}
				onClick={() => void zoomOut()}
			>
				<Minus aria-hidden />
			</Button>
			<Button
				variant="ghost"
				size="icon-sm"
				aria-label={zoomInLabel}
				title={zoomInLabel}
				disabled={atMax}
				onClick={() => void zoomIn()}
			>
				<Plus aria-hidden />
			</Button>
			<Button
				variant="ghost"
				size="icon-sm"
				aria-label={fitViewLabel}
				title={fitViewLabel}
				onClick={() => void fitView()}
			>
				<Maximize aria-hidden />
			</Button>
			{children}
		</Panel>
	);
}

/**
 * The canvas's minimap: a flat card (no lift) with a 12px radius, nodes in `muted-foreground` at 40%, and the
 * viewport outlined by a 1.5px `ring` line. Takes every xyflow `MiniMap` prop.
 */
function FlowMiniMap({
	className,
	nodeClassName = "fill-muted-foreground/40!",
	nodeBorderRadius = 16,
	maskColor = "transparent",
	maskStrokeColor = "var(--color-ring)",
	maskStrokeWidth = 1.5,
	...props
}: MiniMapProps) {
	return (
		<MiniMap
			data-slot="flow-minimap"
			className={cn(
				surfaceVariants({ material: "card" }),
				"bg-card! m-3! overflow-hidden rounded-xl shadow-none",
				className,
			)}
			nodeClassName={nodeClassName}
			nodeBorderRadius={nodeBorderRadius}
			maskColor={maskColor}
			maskStrokeColor={maskStrokeColor}
			maskStrokeWidth={maskStrokeWidth}
			{...props}
		/>
	);
}

/* -------------------------------------------------------------------------------------------------
 * Handles and buttons
 * -----------------------------------------------------------------------------------------------*/

/**
 * A handle's look. `default` is the board's `size-2` `muted-foreground/60` dot laid over
 * `card-solid` (so edges never show through it) with a `ring-2` in `background`; `add` is a 28px popover button that adds a node when clicked (pass `onClick`) and still
 * connects when dragged; `hidden` keeps the connection point but draws nothing.
 */
const flowHandleVariants = cva("", {
	variants: {
		variant: {
			default:
				"bg-card-solid! before:bg-muted-foreground/60 ring-background size-2! min-h-0! min-w-0! rounded-full! border-0! ring-2 before:absolute before:inset-0 before:rounded-full",
			add: [
				surfaceVariants({ material: "popover" }),
				"border-edge! bg-popover! text-muted-foreground hover:border-ring! hover:text-ring pointer-events-auto! flex! size-7! cursor-pointer items-center justify-center rounded-full! border! transition-[color,box-shadow,border-color] [&_svg]:pointer-events-none [&_svg:not([class*='size-'])]:size-3.5",
			],
			hidden: "size-0! min-h-0! min-w-0! border-0! bg-transparent! opacity-0",
		},
	},
	defaultVariants: { variant: "default" },
});

/** Props for {@link FlowHandle}: every xyflow `Handle` prop plus a `variant`. */
type FlowHandleProps = HandleProps &
	Omit<ComponentProps<"div">, keyof HandleProps> &
	VariantProps<typeof flowHandleVariants>;

/** A connection point on a node, styled to the board; see {@link flowHandleVariants}. */
function FlowHandle({
	variant = "default",
	className,
	children,
	...props
}: FlowHandleProps) {
	return (
		<Handle
			data-slot="flow-handle"
			data-variant={variant}
			className={cn(flowHandleVariants({ variant }), className)}
			{...props}
		>
			{children ?? (variant === "add" ? <Plus aria-hidden /> : null)}
		</Handle>
	);
}

/**
 * The round popover buttons that sit on nodes and edges: `xs` 20px (remove a link), `sm` 24px
 * (locked, or an icon in a tone), `default` 28px (add a node). Open (`aria-expanded` or a Base
 * UI popup trigger) turns the edge and icon `ring` and draws the 2px focus ring, 2px off.
 */
const flowButtonVariants = cva(
	[
		surfaceVariants({ material: "popover" }),
		"nodrag nopan text-muted-foreground hover:text-foreground aria-expanded:border-ring aria-expanded:text-ring aria-expanded:ring-ring aria-expanded:ring-offset-background data-popup-open:border-ring data-popup-open:text-ring data-popup-open:ring-ring data-popup-open:ring-offset-background inline-flex shrink-0 cursor-pointer items-center justify-center rounded-full transition-[color,box-shadow,border-color] disabled:pointer-events-none disabled:opacity-50 aria-expanded:ring-2 aria-expanded:ring-offset-2 data-popup-open:ring-2 data-popup-open:ring-offset-2 [&_svg]:pointer-events-none [&_svg]:shrink-0",
		focusRing,
	],
	{
		variants: {
			size: {
				xs: "size-5 [&_svg:not([class*='size-'])]:size-2.5",
				sm: "size-6 [&_svg:not([class*='size-'])]:size-3",
				default: "size-7 [&_svg:not([class*='size-'])]:size-3.5",
			},
		},
		defaultVariants: { size: "default" },
	},
);

/** Props for {@link FlowButton}. */
type FlowButtonProps = ButtonPrimitive.Props &
	VariantProps<typeof flowButtonVariants> & {
		/** Draws the icon in a chart tone instead of `muted-foreground`. */
		tone?: FlowTone;
	};

/** A round popover button for a node corner or an edge's midpoint; give it an `aria-label`. */
function FlowButton({
	className,
	size = "default",
	tone,
	...props
}: FlowButtonProps) {
	return (
		<ButtonPrimitive
			data-slot="flow-button"
			className={cn(
				flowButtonVariants({ size }),
				tone && chartToneText[tone],
				className,
			)}
			{...props}
		/>
	);
}

/* -------------------------------------------------------------------------------------------------
 * Nodes
 * -----------------------------------------------------------------------------------------------*/

/**
 * A node shell's state: the card material at a 16px radius, flat while idle; a status adds the
 * `sm` lift and a 2px ring in the status colour. Running takes the large lift instead, and the
 * ring sweep behind the card (drawn by {@link FlowNode}).
 */
const flowNodeVariants = cva(
	[
		surfaceVariants({ material: "card" }),
		"in-focus-visible:ring-ring in-focus-visible:ring-offset-background relative transition-[box-shadow,opacity] in-focus-visible:ring-2 in-focus-visible:ring-offset-2",
	],
	{
		variants: {
			status: {
				idle: "shadow-none",
				running: "ring-ring shadow-lg ring-2",
				done: "ring-success/70 shadow-sm ring-2",
				failed: "ring-destructive/75 shadow-sm ring-2",
				waiting: "ring-warning/70 shadow-sm ring-2",
			},
		},
		defaultVariants: { status: "idle" },
	},
);

const STATUS_ICON: Record<Exclude<FlowStatus, "idle">, ReactNode> = {
	running: (
		<Loader aria-hidden className="text-ring motion-safe:animate-spin" />
	),
	done: <CircleCheck aria-hidden className="text-success" />,
	failed: <CircleX aria-hidden className="text-destructive" />,
	waiting: <Clock aria-hidden className="text-warning" />,
};

/** An output of a multi-output node: one row with its own source handle. */
interface FlowNodeOutput {
	/** The source handle's id; edges from this output name it as `sourceHandle`. */
	id: string;
	/** The output's name, set in mono. */
	label: ReactNode;
	/** A short mark before the handle, such as a condition number or "Else". */
	hint?: ReactNode;
	/** Whether a link may start from this output; defaults to the handle's default (true). */
	isConnectable?: boolean;
}

/** Props for {@link FlowNode}. */
interface FlowNodeProps extends Omit<ComponentProps<"div">, "title"> {
	/** The node's icon, drawn in a 36px tile in the tone. */
	icon?: ReactNode;
	/** The chart slot for the icon tile; muted when left out. */
	tone?: FlowTone;
	/** The node's name, 14/20 medium, truncated. */
	title?: ReactNode;
	/** A line under the title, 12px muted, truncated. */
	description?: ReactNode;
	/** The run state: a ring and an icon in the status colour; running adds a ring sweep. */
	status?: FlowStatus;
	/** The status icon's accessible name; without it the icon is decorative. */
	statusLabel?: string;
	/** Draws the selection ring. */
	selected?: boolean;
	/** Draws the `primary` ring for a node on the path to the selection. */
	onPath?: boolean;
	/** Fades the node to 25%, for nodes outside a filter or trace. */
	dimmed?: boolean;
	/** Buttons for a popover pill above the node's top edge, shown on hover, focus, or selection. */
	actions?: ReactNode;
	/** `diamond` draws a 44px start node: the icon in a rotated card with a `success` edge. */
	shape?: "card" | "diamond";
	/** Rows with one source handle each, for a node with several exits. */
	outputs?: FlowNodeOutput[];
	/** Content at the end of the title row, such as a status badge. */
	trailing?: ReactNode;
	/** Content under the title row, and the node's `FlowHandle`s. */
	children?: ReactNode;
}

/** The running ring sweep: a conic `ring` gradient turning behind the card. */
function FlowNodeSweep() {
	return (
		<span
			aria-hidden
			data-slot="flow-node-sweep"
			className="pointer-events-none absolute -inset-1 overflow-hidden rounded-3xl"
		>
			<span className="via-ring absolute top-1/2 left-1/2 aspect-square w-2/1 -translate-x-1/2 -translate-y-1/2 bg-conic-200 from-transparent via-22% to-transparent to-45% motion-safe:animate-spin" />
		</span>
	);
}

/** The status icon at the end of the title row, named when `label` is given. */
function FlowNodeStatusIcon({
	status,
	label,
}: {
	status: FlowStatus;
	label?: string;
}) {
	if (status === "idle") return null;
	const className =
		"inline-flex shrink-0 [&_svg:not([class*='size-'])]:size-4";
	return label ? (
		<span
			data-slot="flow-node-status"
			role="img"
			aria-label={label}
			className={className}
		>
			{STATUS_ICON[status]}
		</span>
	) : (
		<span data-slot="flow-node-status" aria-hidden className={className}>
			{STATUS_ICON[status]}
		</span>
	);
}

/**
 * A graph node with no domain in it: an icon in a tone, a title, a description, and a run status.
 * Put `FlowHandle`s in `children`; React Flow passes `selected` in `NodeProps`. With
 * `shape="diamond"` it is a start node, and with `outputs` a node with one exit per row.
 */
function FlowNode({
	icon,
	tone,
	title,
	description,
	status = "idle",
	statusLabel,
	selected = false,
	onPath = false,
	dimmed = false,
	actions,
	shape = "card",
	outputs,
	trailing,
	className,
	children,
	...props
}: FlowNodeProps) {
	const ringClass = selected ? SELECTED_RING : onPath ? PATH_RING : undefined;
	const rootData = {
		"data-status": status,
		"data-shape": shape,
		"data-selected": selected || undefined,
		"data-on-path": onPath || undefined,
		"data-dimmed": dimmed || undefined,
	};

	if (shape === "diamond") {
		return (
			<div
				data-slot="flow-node"
				{...rootData}
				className={cn(
					"group/flow-node relative isolate flex size-16 items-center justify-center",
					dimmed && "opacity-25",
					className,
				)}
				{...props}
			>
				<div
					data-slot="flow-node-shell"
					className={cn(
						flowNodeVariants({ status }),
						"border-success/50 size-11 rotate-45 rounded-xl border-2",
						ringClass,
					)}
				/>
				<span
					data-slot="flow-node-icon"
					className={cn(
						"pointer-events-none absolute inset-0 flex items-center justify-center [&_svg:not([class*='size-'])]:size-4",
						tone ? chartToneText[tone] : "text-success",
					)}
				>
					{icon}
				</span>
				{title ? (
					<span
						data-slot="flow-node-title"
						className="pointer-events-none absolute top-full left-1/2 mt-1 -translate-x-1/2 text-xs font-medium whitespace-nowrap"
					>
						{title}
					</span>
				) : null}
				{actions ? <FlowNodeActions>{actions}</FlowNodeActions> : null}
				{children}
			</div>
		);
	}

	return (
		<div
			data-slot="flow-node"
			{...rootData}
			className={cn(
				"group/flow-node relative isolate w-60",
				dimmed && "opacity-25",
				className,
			)}
			{...props}
		>
			{status === "running" ? <FlowNodeSweep /> : null}
			<div
				data-slot="flow-node-shell"
				className={cn(
					flowNodeVariants({ status }),
					"flex min-h-14 flex-col justify-center gap-2 rounded-2xl px-3 py-1.5 has-data-[slot=flow-node-outputs]:py-2.5",
					ringClass,
					// A selected or on-path ring brings the `sm` lift; a running node keeps its large one.
					ringClass && status === "running" && "shadow-lg",
				)}
			>
				<div className="flex min-w-0 items-center gap-2.5">
					{icon ? (
						<span
							data-slot="flow-node-icon"
							aria-hidden
							className={cn(ICON_TILE, "size-9", toneTile(tone))}
						>
							{icon}
						</span>
					) : null}
					<div className="min-w-0 flex-1">
						<div
							data-slot="flow-node-title"
							className="truncate text-sm leading-5 font-medium"
						>
							{title}
						</div>
						{description ? (
							<div
								data-slot="flow-node-description"
								className="text-muted-foreground truncate text-xs"
							>
								{description}
							</div>
						) : null}
					</div>
					{trailing}
					<FlowNodeStatusIcon status={status} label={statusLabel} />
				</div>
				{outputs?.length ? (
					<div
						data-slot="flow-node-outputs"
						className="flex flex-col gap-1"
					>
						{outputs.map((output) => (
							<div
								key={output.id}
								data-slot="flow-node-output"
								className="relative flex h-6 min-w-0 items-center justify-between gap-2 pr-3 text-xs"
							>
								<span className="min-w-0 truncate font-mono">
									{output.label}
								</span>
								{output.hint ? (
									<span className="text-muted-foreground shrink-0 font-medium">
										{output.hint}
									</span>
								) : null}
								<FlowHandle
									type="source"
									position={Position.Right}
									id={output.id}
									isConnectable={output.isConnectable}
								/>
							</div>
						))}
					</div>
				) : null}
				{children}
			</div>
			{actions ? <FlowNodeActions>{actions}</FlowNodeActions> : null}
		</div>
	);
}

/**
 * The popover pill of node actions, 14px above the node's top edge at its end. Hidden until the
 * node is hovered, holds focus, or is selected; it never starts a drag or pan. Fill it with
 * `Button variant="ghost" size="icon-xs"`, each with an `aria-label`.
 */
function FlowNodeActions({ className, ...props }: ComponentProps<"div">) {
	return (
		<div
			data-slot="flow-node-actions"
			className={cn(
				surfaceVariants({ material: "popover" }),
				"nodrag nopan pointer-events-none absolute -top-3.5 right-2 z-10 inline-flex items-center gap-0.5 rounded-full p-0.5 opacity-0 transition-opacity group-focus-within/flow-node:pointer-events-auto group-focus-within/flow-node:opacity-100 group-hover/flow-node:pointer-events-auto group-hover/flow-node:opacity-100 group-data-selected/flow-node:pointer-events-auto group-data-selected/flow-node:opacity-100",
				className,
			)}
			{...props}
		/>
	);
}

/** A column of a {@link FlowTableNode}. */
interface FlowTableRow {
	/** The row's handle id; defaults to `name`. */
	id?: string;
	/** The column name, in mono. */
	name: string;
	/** The column type, in mono at the end. */
	type?: ReactNode;
	/** A key mark in the 28px lead cell, such as a key icon or "FK". */
	key?: ReactNode;
	/** A second mono line naming what the column refers to; makes the row 48px. */
	ref?: ReactNode;
}

/** Props for {@link FlowTableNode}. */
interface FlowTableNodeProps extends Omit<ComponentProps<"div">, "title"> {
	/** The table's name, in the header. */
	title: ReactNode;
	/** The header icon, in a 32px tile in the tone. */
	icon?: ReactNode;
	/** The chart slot for the icon tile; muted when left out. */
	tone?: FlowTone;
	/** The columns, one row and handle each. */
	rows: FlowTableRow[];
	/** The id (or name) of a row to tint, such as the column a selected link uses. */
	highlightedRow?: string;
	/** Draws the selection ring. */
	selected?: boolean;
	/** Fades the node to 25%. */
	dimmed?: boolean;
	/** Buttons at the end of the header, such as a 28px ghost edit button. */
	actions?: ReactNode;
	/** Which handles each row carries: a target on the left, a source on the right, or both. */
	rowHandles?: "both" | "source" | "target" | "none";
}

/**
 * A table drawn as a node: a muted 48px header with the icon and title, then a row per column
 * (key mark, mono name with an optional reference line, mono type) with its own handles, so
 * links join columns. A highlighted row is tinted `ring/10`.
 */
function FlowTableNode({
	title,
	icon,
	tone,
	rows,
	highlightedRow,
	selected = false,
	dimmed = false,
	actions,
	rowHandles = "both",
	className,
	...props
}: FlowTableNodeProps) {
	return (
		<div
			data-slot="flow-table-node"
			data-selected={selected || undefined}
			data-dimmed={dimmed || undefined}
			className={cn(
				flowNodeVariants(),
				"flex w-64 flex-col rounded-2xl",
				selected && SELECTED_RING,
				dimmed && "opacity-25",
				className,
			)}
			{...props}
		>
			<div
				data-slot="flow-table-node-header"
				className="border-border bg-muted flex h-12 items-center gap-2.5 rounded-t-[inherit] border-b pr-2 pl-3"
			>
				{icon ? (
					<span
						aria-hidden
						data-slot="flow-table-node-icon"
						className={cn(ICON_TILE, "size-8", toneTile(tone))}
					>
						{icon}
					</span>
				) : null}
				<span
					data-slot="flow-table-node-title"
					className="min-w-0 flex-1 truncate text-sm font-medium"
				>
					{title}
				</span>
				{actions}
			</div>
			{rows.map((row) => {
				const rowId = row.id ?? row.name;
				const highlighted = highlightedRow === rowId;
				return (
					<div
						key={rowId}
						data-slot="flow-table-node-row"
						data-highlighted={highlighted || undefined}
						className={cn(
							"border-border relative flex items-center gap-1.5 border-b px-3 last:rounded-b-[inherit] last:border-b-0",
							row.ref ? "h-12" : "h-9",
							highlighted && "bg-ring/10",
						)}
					>
						<span
							data-slot="flow-table-node-key"
							className="text-muted-foreground inline-flex w-7 shrink-0 text-xs font-medium [&_svg:not([class*='size-'])]:size-3.5"
						>
							{row.key}
						</span>
						<span className="min-w-0 flex-1">
							<span className="block truncate font-mono text-xs">
								{row.name}
							</span>
							{row.ref ? (
								<span className="text-muted-foreground block truncate font-mono text-xs">
									{row.ref}
								</span>
							) : null}
						</span>
						{row.type ? (
							<span className="text-muted-foreground shrink-0 font-mono text-xs">
								{row.type}
							</span>
						) : null}
						{rowHandles === "both" || rowHandles === "target" ? (
							<FlowHandle
								type="target"
								position={Position.Left}
								id={rowId}
							/>
						) : null}
						{rowHandles === "both" || rowHandles === "source" ? (
							<FlowHandle
								type="source"
								position={Position.Right}
								id={rowId}
							/>
						) : null}
					</div>
				);
			})}
		</div>
	);
}

/** Props for {@link FlowGroup}. */
interface FlowGroupProps extends Omit<ComponentProps<"div">, "title"> {
	/** The group's name, in a popover pill on its top edge. */
	title: ReactNode;
	/** What the collapsed group holds, such as "3 nodes", at its bottom left. */
	count?: ReactNode;
	/** Collapsed draws a dashed `border` edge on `muted`; expanded a `primary/20` edge on `primary/5`. */
	collapsed?: boolean;
	/** Makes the title pill a button that toggles `collapsed`. */
	onCollapsedChange?: (collapsed: boolean) => void;
}

/**
 * A frame around a set of nodes, sized by its React Flow node. The title pill sits 12px above
 * the top edge; with `onCollapsedChange` it is the expand and collapse button.
 */
function FlowGroup({
	title,
	count,
	collapsed = false,
	onCollapsedChange,
	className,
	children,
	...props
}: FlowGroupProps) {
	const Chevron = collapsed ? ChevronRight : ChevronDown;
	const pillClass = cn(
		surfaceVariants({ material: "popover" }),
		"absolute -top-3 left-3 inline-flex h-6 max-w-[calc(100%-1.5rem)] items-center gap-1 rounded-full px-2.5 text-xs font-medium [&_svg]:size-3 [&_svg]:shrink-0",
	);
	const pillContent = (
		<>
			<span className="min-w-0 truncate">{title}</span>
			<Chevron aria-hidden />
		</>
	);
	return (
		<div
			data-slot="flow-group"
			data-collapsed={collapsed || undefined}
			className={cn(
				"relative size-full min-h-18 rounded-2xl border-2",
				collapsed
					? "border-border bg-muted border-dashed"
					: "border-primary/20 bg-primary/5",
				className,
			)}
			{...props}
		>
			{onCollapsedChange ? (
				<button
					type="button"
					data-slot="flow-group-title"
					aria-expanded={!collapsed}
					onClick={(event) => {
						event.stopPropagation();
						onCollapsedChange(!collapsed);
					}}
					className={cn(
						pillClass,
						"nodrag nopan cursor-pointer",
						focusRing,
					)}
				>
					{pillContent}
				</button>
			) : (
				<span data-slot="flow-group-title" className={pillClass}>
					{pillContent}
				</span>
			)}
			{collapsed && count != null ? (
				<span
					data-slot="flow-group-count"
					className="text-muted-foreground absolute bottom-3 left-3.5 text-xs tabular-nums"
				>
					{count}
				</span>
			) : null}
			{children}
		</div>
	);
}

/* -------------------------------------------------------------------------------------------------
 * Edges
 * -----------------------------------------------------------------------------------------------*/

/** What a {@link FlowEdge} reads from its edge's `data` when used as an edge type. */
interface FlowEdgeData extends Record<string, unknown> {
	/** The run state, drawn as the stroke colour. */
	status?: FlowStatus;
	/** Draws the edge in `primary` at 2px, for the path to the selection. */
	onPath?: boolean;
	/** Draws the edge dashed (6 4), such as for a manual or optional link. */
	dashed?: boolean;
}

/** Props for {@link FlowEdge}: xyflow's `EdgeProps`, with `data` fields also settable as props. */
type FlowEdgeProps = Omit<EdgeProps<Edge<FlowEdgeData>>, "pathOptions"> &
	FlowEdgeData & {
		/** The route: a curve (default), right angles with rounded corners, or a straight line. */
		pathType?: "bezier" | "smoothstep" | "straight";
		/** Route options: `curvature` (bezier), `borderRadius`, `offset`, `centerX`, `centerY`. */
		pathOptions?: {
			curvature?: number;
			borderRadius?: number;
			offset?: number;
			centerX?: number;
			centerY?: number;
		};
		/** Draws the board's 8x9 arrowhead at the target; ignored when `markerEnd` is set. */
		arrow?: boolean;
		/** Classes for the path. */
		className?: string;
		/** Classes for the arrowhead, which is filled apart from the path's stroke. */
		arrowClassName?: string;
		/** Content at the edge's midpoint, such as a `FlowButton`. */
		children?: ReactNode;
	};

/** The stroke for each state: colour and width, with `!` because xyflow's path rule is unlayered. */
const EDGE_STROKE = {
	idle: "stroke-muted-foreground/60! stroke-[1.5]!",
	path: "stroke-primary! stroke-2!",
	running: "stroke-ring! stroke-2!",
	done: "stroke-success! stroke-2!",
	failed: "stroke-destructive! stroke-2!",
	waiting: "stroke-warning! stroke-2!",
} as const;

const EDGE_ARROW_FILL = {
	idle: "fill-muted-foreground/60",
	path: "fill-primary",
	running: "fill-ring",
	done: "fill-success",
	failed: "fill-destructive",
	waiting: "fill-warning",
} as const;

/**
 * A link between nodes: a bezier, smooth-step, or straight path stroked by state (default
 * `muted-foreground` 60% at 1.5px; selected or on-path `primary` 2px; running, done, failed,
 * waiting 2px in the status colour), optionally dashed, with an 8x9 arrowhead. Register it as an
 * edge type, or wrap it to add midpoint content as `children`.
 */
function FlowEdge({
	id,
	sourceX,
	sourceY,
	targetX,
	targetY,
	sourcePosition = Position.Right,
	targetPosition = Position.Left,
	data,
	selected,
	status = data?.status ?? "idle",
	onPath = data?.onPath ?? false,
	dashed = data?.dashed ?? false,
	pathType = "bezier",
	pathOptions,
	arrow = true,
	markerStart,
	markerEnd,
	style,
	interactionWidth,
	label,
	labelStyle,
	labelShowBg,
	labelBgStyle,
	labelBgPadding,
	labelBgBorderRadius,
	className,
	arrowClassName,
	children,
}: FlowEdgeProps) {
	const markerId = `flow-edge-arrow-${useId().replace(/[^\w-]/g, "")}`;
	const position = {
		sourceX,
		sourceY,
		sourcePosition,
		targetX,
		targetY,
		targetPosition,
	};
	const [path, labelX, labelY] =
		pathType === "straight"
			? getStraightPath(position)
			: pathType === "smoothstep"
				? getSmoothStepPath({ ...position, ...pathOptions })
				: getBezierPath({
						...position,
						curvature: pathOptions?.curvature,
					});
	const tone = selected || onPath ? "path" : status;
	const drawArrow = arrow && !markerEnd;

	return (
		<>
			{drawArrow ? (
				<defs>
					<marker
						id={markerId}
						viewBox="-8 -4.5 8 9"
						markerWidth={8}
						markerHeight={9}
						markerUnits="userSpaceOnUse"
						orient="auto-start-reverse"
						refX={0}
						refY={0}
					>
						<path
							d="M-8,-4.5 L0,0 L-8,4.5 Z"
							className={cn(
								EDGE_ARROW_FILL[tone],
								arrowClassName,
							)}
						/>
					</marker>
				</defs>
			) : null}
			<BaseEdge
				id={id}
				data-slot="flow-edge"
				data-status={status}
				data-on-path={onPath || undefined}
				path={path}
				labelX={labelX}
				labelY={labelY}
				label={label}
				labelStyle={labelStyle}
				labelShowBg={labelShowBg}
				labelBgStyle={labelBgStyle}
				labelBgPadding={labelBgPadding}
				labelBgBorderRadius={labelBgBorderRadius}
				markerStart={markerStart}
				markerEnd={drawArrow ? `url(#${markerId})` : markerEnd}
				strokeDasharray={dashed ? "6 4" : undefined}
				strokeLinecap="round"
				interactionWidth={interactionWidth}
				style={style}
				className={cn(EDGE_STROKE[tone], className)}
			/>
			{children ? (
				<EdgeLabelRenderer>
					<div
						data-slot="flow-edge-label"
						className="nodrag nopan pointer-events-auto absolute"
						style={{
							transform: `translate(-50%, -50%) translate(${labelX}px, ${labelY}px)`,
						}}
					>
						{children}
					</div>
				</EdgeLabelRenderer>
			) : null}
		</>
	);
}

/* -------------------------------------------------------------------------------------------------
 * Status badge
 * -----------------------------------------------------------------------------------------------*/

/** A step's run state as a badge. */
type FlowRunStatus =
	| "waiting"
	| "running"
	| "needs-input"
	| "done"
	| "failed"
	| "skipped"
	| "cancelled";

const RUN_STATUS_BADGE: Record<
	FlowRunStatus,
	{
		variant: "secondary" | "info" | "warning" | "success" | "destructive";
		label: string;
	}
> = {
	waiting: { variant: "secondary", label: "Waiting" },
	running: { variant: "info", label: "Running" },
	"needs-input": { variant: "warning", label: "Needs input" },
	done: { variant: "success", label: "Done" },
	failed: { variant: "destructive", label: "Failed" },
	skipped: { variant: "secondary", label: "Skipped" },
	cancelled: { variant: "secondary", label: "Cancelled" },
};

/** Props for {@link FlowStatusBadge}. */
type FlowStatusBadgeProps = Omit<ComponentProps<typeof Badge>, "variant"> & {
	/** The run state; picks the Badge kind. */
	status: FlowRunStatus;
};

/**
 * A run state on `Badge`, 24px tall: status kinds take Badge's status tint (10% light, 15%
 * dark) with text in the token, and
 * waiting, skipped, and cancelled use `secondary`. `children` is the label (pass translated
 * text); the English state name is the fallback.
 */
function FlowStatusBadge({
	status,
	className,
	children,
	...props
}: FlowStatusBadgeProps) {
	const kind = RUN_STATUS_BADGE[status];
	return (
		<Badge
			data-status={status}
			variant={kind.variant}
			className={cn("h-6 px-2.5 font-medium", className)}
			{...props}
		>
			{children ?? kind.label}
		</Badge>
	);
}

export {
	FlowButton,
	type FlowButtonProps,
	FlowCanvas,
	type FlowCanvasProps,
	FlowControls,
	type FlowControlsProps,
	FlowEdge,
	type FlowEdgeData,
	type FlowEdgeProps,
	FlowGroup,
	type FlowGroupProps,
	FlowHandle,
	type FlowHandleProps,
	FlowMiniMap,
	FlowNode,
	FlowNodeActions,
	type FlowNodeOutput,
	type FlowNodeProps,
	type FlowRunStatus,
	type FlowStatus,
	FlowStatusBadge,
	type FlowStatusBadgeProps,
	FlowTableNode,
	type FlowTableNodeProps,
	type FlowTableRow,
	type FlowTone,
	flowButtonVariants,
	flowHandleVariants,
	flowNodeVariants,
};
