import {
	Controls,
	type Edge,
	MiniMap,
	type Node,
	ReactFlow,
	type ReactFlowInstance,
	useEdgesState,
	useNodesState,
} from "@xyflow/react";
import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import "@xyflow/react/dist/style.css";
import { Button, Input, useTheme } from "@semoss/ui/next";
import { MetamodelContext, type MetamodelContextType } from "@/contexts";
import type {
	MetamodelColumnDetails,
	MetamodelColumnEdit,
	MetamodelTableEdit,
} from "@/contexts/MetamodelContext";
import type {
	ColumnOption,
	Property,
} from "../import/database/metamodel-types";
import {
	createPropertiesFromNames,
	edgeIdsEqual,
	nodeIdsEqual,
	updateColumnProperties,
} from "../import/database/metamodel-utils";
import { Editmetamodel } from "./edit-meta-model";
import { EditTable } from "./edit-table";
import { FloatingEdge } from "./floating-edge";
import {
	createLabelMeasurer,
	FIT_MAX_ZOOM,
	FIT_PADDING,
	FOCUS_ZOOM,
	getMinZoom,
	getTableCardSize,
	getTableHandles,
	getTablesExtent,
	isLargeMetamodel,
} from "./meta-model-canvas";
import { MetamodelNode } from "./meta-model-node";

// TYPES & CONSTANTS

const edgeTypes = {
	floating: FloatingEdge,
};

const nodeTypes = {
	metamodel: MetamodelNode,
};

/** Where the canvas looks until it is fitted to the tables. */
const DEFAULT_VIEWPORT = { x: 70, y: 50, zoom: FIT_MAX_ZOOM };

/** How the zoom controls' fit button fits the tables: as the canvas fits them on load. */
const CONTROLS_FIT_OPTIONS = { padding: FIT_PADDING, maxZoom: FIT_MAX_ZOOM };

const normalizeSearchValue = (value: string) =>
	value.toLowerCase().replace(/[\s_]+/g, "");

type SearchMatch = {
	nodeId: string;
	columnIndex: number | null;
};

const getSearchMatchKey = (match: SearchMatch | null) =>
	match ? `${match.nodeId}:${match.columnIndex ?? "table"}` : null;

export type MetamodelNodeType = Node<
	React.ComponentProps<typeof MetamodelNode>["data"]
>;

/**
 * Whether two lists hold the same tables, by id, each with as many columns:
 * what tells the canvas its owner passed a different metamodel, rather than
 * the same one back after a move.
 */
const haveSameTables = (
	a: MetamodelNodeType[] = [],
	b: MetamodelNodeType[] = [],
): boolean => {
	if (a.length !== b.length) {
		return false;
	}
	for (let i = 0; i < a.length; i++) {
		if (
			a[i].id !== b[i].id ||
			(a[i].data?.properties?.length ?? 0) !==
				(b[i].data?.properties?.length ?? 0)
		) {
			return false;
		}
	}
	return true;
};

/** Whether two lists hold the same links, by id and both ends. */
const haveSameLinks = (a: Edge[] = [], b: Edge[] = []): boolean => {
	if (a.length !== b.length) {
		return false;
	}
	for (let i = 0; i < a.length; i++) {
		if (
			a[i].id !== b[i].id ||
			a[i].source !== b[i].source ||
			a[i].target !== b[i].target
		) {
			return false;
		}
	}
	return true;
};

interface MetamodelProps {
	nodes?: MetamodelNodeType[];
	edges?: Edge[];
	selectedNode?: MetamodelNodeType | null;
	onSelectNode?: (selected: MetamodelNodeType | null) => void;
	callback?: (data) => void;
	isInteractive?: boolean;
	isEditable?: boolean;
	onMetaModelUpdate?: (snapshot: MetamodelNodeType[]) => void;
	dataSourceId?: number | string;
	resetKey?: number;
	columnOptions?: ColumnOption[];
	autoFocusSelectedNode?: boolean;
	highlightSearchTerm?: string;
	showSearch?: boolean;
	searchValue?: string;
	onSearchValueChange?: (value: string) => void;
	onSearchMatchChange?: (match: SearchMatch | null) => void;
	searchInputTestId?: string;
	onViewColumnMetadata?: (payload: MetamodelColumnDetails) => void;
}

// COMPONENT

/**
 * A metamodel's tables and the links between them on a canvas, which can be
 * searched, and dragged and edited when the owner allows it.
 *
 * The canvas stays responsive with thousands of tables: each card's size is
 * worked out from its names before it is drawn and given to React Flow as
 * measured, with its link handles, so React Flow places, fits and links every
 * card while drawing only the ones on screen. A large metamodel also draws its
 * tables as summaries, name and column count, when zoomed out, and the view
 * fits the whole metamodel on load, zooming out as far as that takes.
 */
export const Metamodel = (props: MetamodelProps) => {
	const {
		selectedNode = null,
		onSelectNode = () => null,
		nodes = [],
		edges = [],
		callback,
		isInteractive,
		isEditable = false,
		onMetaModelUpdate,
		dataSourceId,
		resetKey,
		columnOptions,
		autoFocusSelectedNode = false,
		highlightSearchTerm,
		showSearch = true,
		searchValue,
		onSearchValueChange,
		onSearchMatchChange,
		searchInputTestId = "metamodel-search-input",
		onViewColumnMetadata,
	} = props;

	// STATE

	const [data, setData] = useState<{
		nodes: MetamodelNodeType[];
		edges: Edge[];
	}>({
		nodes: nodes ?? [],
		edges: edges ?? [],
	});

	const [openEditColumnModal, setOpenEditColumnModal] = useState(false);
	const [columnToEdit, setColumnToEdit] =
		useState<MetamodelColumnEdit | null>(null);

	const existingColumnNames = useMemo(() => {
		if (!columnToEdit) return [];
		const node = data.nodes.find((n) => n.id === columnToEdit.nodeId);
		if (!node) return [];
		return (node.data?.properties || [])
			.filter((prop) => prop.id !== columnToEdit.columnId)
			.map((prop) => prop.name.toLowerCase());
	}, [columnToEdit, data.nodes]);

	const [openEditTableModal, setOpenEditTableModal] = useState(false);
	const [tableToEdit, setTableToEdit] = useState<null | {
		nodeId: string;
		name: string;
	}>(null);
	const [availableColumnNames, setAvailableColumnNames] = useState<
		ColumnOption[]
	>([]);
	const [internalSearchTerm, setInternalSearchTerm] = useState("");
	const [searchMatchIndex, setSearchMatchIndex] = useState(0);
	const [flowInstance, setFlowInstance] = useState<ReactFlowInstance | null>(
		null,
	);
	// how far out the canvas zooms, set when the view is fitted to the tables
	const [minZoom, setMinZoom] = useState(() => getMinZoom(null));
	// the measurer belongs to this canvas, so the names it remembers go with it
	const [measureLabel] = useState(createLabelMeasurer);

	// REFS

	const isInitialMount = useRef<Record<string | number, boolean>>({});
	const resetKeyRef = useRef<number | null>(null);
	const currentDataSourceRef = useRef<string | number | null>(null);
	const lastFocusedSearchMatchRef = useRef<string | null>(null);
	const lastEmittedSearchMatchRef = useRef<string | null>(null);
	const lastAutoFocusedSelectedNodeRef = useRef<string | null>(null);
	const lastPropsRef = useRef<{ nodes: MetamodelNodeType[]; edges: Edge[] }>({
		nodes: [],
		edges: [],
	});
	// whether the view is fitted to the tables drawn; cleared when they are
	// all removed and on a reset, so the next tables are fitted again
	const isFittedRef = useRef(false);
	// the owner's latest callbacks, so an owner that passes new functions on
	// every render does not change the cards' context and draw every card again
	const onSelectNodeRef = useRef(onSelectNode);
	const onViewColumnMetadataRef = useRef(onViewColumnMetadata);
	useEffect(() => {
		onSelectNodeRef.current = onSelectNode;
		onViewColumnMetadataRef.current = onViewColumnMetadata;
	});

	// MODAL HANDLERS

	const openEditForColumn = useCallback((payload: MetamodelColumnEdit) => {
		setColumnToEdit(payload);
		setOpenEditColumnModal(true);
	}, []);

	const closeEditModal = useCallback(() => {
		setOpenEditColumnModal(false);
		setColumnToEdit(null);
	}, []);

	const openEditTable = useCallback((payload: MetamodelTableEdit) => {
		setTableToEdit(payload);
		setOpenEditTableModal(true);
	}, []);

	const closeEditTableModal = useCallback(() => {
		setOpenEditTableModal(false);
		setTableToEdit(null);
	}, []);

	// MEMOIZED VALUES

	const hasColumnDetails = Boolean(onViewColumnMetadata);

	/**
	 * A node as the canvas draws it: its card's size, which React Flow takes as
	 * measured, and its link handles, so React Flow can place, fit and link a
	 * card it has not drawn. A node that has them already comes back as it is,
	 * so React Flow keeps it without work.
	 */
	const toCanvasNode = useCallback(
		(node: MetamodelNodeType): MetamodelNodeType => {
			const nodeData =
				typeof node.data?.name === "string" &&
				Array.isArray(node.data?.properties)
					? node.data
					: {
							...node.data,
							name: node.data?.name ?? "",
							properties: node.data?.properties ?? [],
						};
			const size = getTableCardSize(
				nodeData.name,
				nodeData.properties,
				{ editable: isEditable, columnDetails: hasColumnDetails },
				measureLabel,
			);
			if (
				nodeData === node.data &&
				node.measured?.width === size.width &&
				node.measured?.height === size.height &&
				node.handles
			) {
				return node;
			}
			return {
				...node,
				data: nodeData,
				measured: size,
				handles: getTableHandles(size),
			};
		},
		[isEditable, hasColumnDetails, measureLabel],
	);

	const [initialFlowNodes] = useState(() => nodes.map(toCanvasNode));

	// CUSTOM HOOKS

	const [flowNodes, setFlowNodes, onFlowNodesChange] =
		useNodesState(initialFlowNodes);
	const [flowEdges, setFlowEdges, onFlowEdgesChange] = useEdgesState(edges);
	const { resolvedTheme } = useTheme();
	const isDarkTheme = resolvedTheme === "dark";

	const effectiveSearchTerm =
		searchValue ?? highlightSearchTerm ?? internalSearchTerm;
	const normalizedSearchTerm = normalizeSearchValue(
		effectiveSearchTerm.trim(),
	);

	// every name in the form the search compares, worked out once for the
	// tables rather than on every key press; the tables' own list, since the
	// canvas's list changes on every frame of a drag
	const searchIndex = useMemo(
		() =>
			data.nodes.map((node) => ({
				nodeId: node.id,
				name: normalizeSearchValue(node.data?.name || ""),
				columns: (node.data?.properties || []).map((property) =>
					normalizeSearchValue(property?.name || ""),
				),
			})),
		[data.nodes],
	);

	const searchMatches = useMemo<SearchMatch[]>(() => {
		if (!normalizedSearchTerm) {
			return [];
		}

		const matches: SearchMatch[] = [];
		for (const table of searchIndex) {
			if (table.name.includes(normalizedSearchTerm)) {
				matches.push({ nodeId: table.nodeId, columnIndex: null });
			}
			table.columns.forEach((column, index) => {
				if (column.includes(normalizedSearchTerm)) {
					matches.push({ nodeId: table.nodeId, columnIndex: index });
				}
			});
		}

		return matches;
	}, [searchIndex, normalizedSearchTerm]);

	const activeSearchMatch =
		searchMatches.length > 0
			? searchMatches[
					Math.min(searchMatchIndex, searchMatches.length - 1)
				]
			: null;
	const activeSearchMatchKey = getSearchMatchKey(activeSearchMatch);

	const drawsSummaries = useMemo(() => isLargeMetamodel(nodes), [nodes]);

	// DATA MUTATION HANDLERS

	const applyColumnEdit = useCallback(
		(payload: {
			name?: string;
			type?: string;
			description?: string;
			logicalNames?: string[];
		}) => {
			if (!columnToEdit) return;

			const { nodeId, columnId } = columnToEdit;

			setData((prev) => {
				const node = prev.nodes.find((n) => n.id === nodeId);
				if (!node) {
					closeEditModal();
					return prev;
				}

				const oldProps: Property[] = Array.isArray(node.data.properties)
					? node.data.properties
					: [];

				const updatedProps = updateColumnProperties(
					oldProps,
					columnId,
					payload,
				);
				if (!updatedProps) {
					closeEditModal();
					return prev;
				}

				const newNodes = prev.nodes.map((n) =>
					n.id === nodeId
						? {
								...n,
								data: {
									...n.data,
									properties: updatedProps,
								},
							}
						: n,
				);

				if (callback) {
					callback({ nodes: newNodes, edges: prev.edges });
				}

				onMetaModelUpdate?.(newNodes);
				closeEditModal();
				return { ...prev, nodes: newNodes };
			});

			setFlowNodes((cur) => {
				if (!Array.isArray(cur)) return cur;

				return cur.map((n) => {
					if (n.id !== nodeId) return n;

					const oldProps: Property[] = Array.isArray(
						n.data?.properties,
					)
						? n.data.properties
						: [];

					const updatedProps = updateColumnProperties(
						oldProps,
						columnId,
						payload,
					);
					if (!updatedProps) return n;

					// a renamed column can change the card's width
					return toCanvasNode({
						...n,
						data: {
							...n.data,
							properties: updatedProps,
						},
					});
				});
			});
		},
		[
			columnToEdit,
			callback,
			closeEditModal,
			onMetaModelUpdate,
			setFlowNodes,
			toCanvasNode,
		],
	);

	const applyReplaceColumnsForNode = useCallback(
		(
			nodeId: string,
			payload: {
				names: string[];
				type?: string;
				description?: string;
				alias?: string;
			},
		) => {
			if (!nodeId) return;

			const names = Array.isArray(payload.names)
				? payload.names.map((s) => (s || "").trim()).filter(Boolean)
				: [];
			const chosenType = payload.type ?? "varchar";
			const { description, alias } = payload;

			setData((prev) => {
				const node = prev.nodes.find((n) => n.id === nodeId);
				if (!node) return prev;

				const existingProps = node.data?.properties || [];

				const newProps = createPropertiesFromNames(
					nodeId,
					names,
					existingProps,
					availableColumnNames,
					chosenType,
				);

				const updatedNodeData = {
					properties: newProps,
					description: description !== null ? description : "",
					name: alias !== null ? alias : node.data?.name,
				};

				const newNodes = prev.nodes.map((n) =>
					n.id === nodeId
						? {
								...n,
								data: {
									...n.data,
									...updatedNodeData,
								},
							}
						: n,
				);

				if (callback) {
					callback({ nodes: newNodes, edges: prev.edges });
				}

				onMetaModelUpdate?.(newNodes);

				return { ...prev, nodes: newNodes };
			});

			setFlowNodes((cur) => {
				if (!Array.isArray(cur)) return cur;

				return cur.map((n) => {
					if (n.id !== nodeId) return n;

					const existingProps = n.data?.properties || [];

					const newProps = createPropertiesFromNames(
						nodeId,
						names,
						existingProps,
						availableColumnNames,
						chosenType,
					);

					const updatedNodeData = {
						properties: newProps,
						description: description !== null ? description : "",
						name: alias !== null ? alias : n.data?.name,
					};

					// new columns and a new name change the card's size
					return toCanvasNode({
						...n,
						data: {
							...n.data,
							...updatedNodeData,
						},
					});
				});
			});
		},
		[
			availableColumnNames,
			callback,
			onMetaModelUpdate,
			setFlowNodes,
			toCanvasNode,
		],
	);

	const handleNodeDragStop = useCallback(
		(
			_event: unknown,
			_node: unknown,
			draggedNodes: MetamodelNodeType[],
		) => {
			// the dragged nodes carry where they were dropped, which the
			// canvas's list may not have yet; every other node is as it is
			const dropped = new Map(
				draggedNodes.map((dragged) => [dragged.id, dragged.position]),
			);
			const nextNodes = flowNodes.map((node) => {
				const position = dropped.get(node.id);
				return position ? { ...node, position, dragging: false } : node;
			});

			setData((prev) => ({ ...prev, nodes: nextNodes }));
			onMetaModelUpdate?.(nextNodes);
		},
		[flowNodes, onMetaModelUpdate],
	);

	const updateData = useCallback((nodeData, action: string) => {
		setData((prev) => {
			const temp = { ...prev };

			if (action === "COLUMN_NAME_CHANGE") {
				for (const node of temp.nodes) {
					if (node.id === nodeData.table.id) {
						for (const col of node.data.properties) {
							if (col.name === nodeData.prevName) {
								col.name = nodeData.newName;
								col.id = nodeData.newName;
							}
						}
					}
				}
				return { ...temp };
			}
			if (action === "COLUMN_TYPE_CHANGE") {
				// handle column type change
			}
			if (action === "COLUMN_DESCRIPTION_CHANGE") {
				// handle column type change
			}
			if (action === "COLUMN_LOGICAL_NAME_CHANGE") {
				// handle column type change
			}

			if (action === "TABLE_NAME_CHANGE") {
				// handle table name change
			}
			if (action === "TABLE_DESCRIPTION_CHANGE") {
				// handle table relationship change
			}
			if (action === "TABLE_RELATIONSHIP_CHANGE") {
				// handle table relationship change
			}
			if (action === "TABLE_POSITION_CHANGE") {
				// handle table relationship change
			}

			return prev;
		});
	}, []);

	// ACTION HANDLERS

	const onSubmit = useCallback(() => {
		const payloadObj = {
			metamodel: { relation: [], nodeProp: {} },
			dataTypeMap: {},
			newHeaders: {},
			additionalDataTypes: {},
			descriptionMap: {},
			logicalNamesMap: {},
			position: [{}],
			nodes: data.nodes,
		};

		for (const edge of data.edges) {
			const relName = `${edge.source}_${edge.target}`;
			payloadObj.metamodel.relation.push({
				fromTable: edge.source,
				toTable: edge.target,
				relName: relName,
			});
		}

		for (const node of data.nodes) {
			for (const col of node.data.properties) {
				payloadObj.dataTypeMap[col.name] = col.type;
			}
			payloadObj.metamodel.nodeProp[node.data.name] = [];
		}

		callback(payloadObj);
	}, [data, callback]);

	const onSelectNodeId = useCallback(
		(id) => {
			let node = null;

			if (id) {
				for (
					let nodeIdx = 0, nodeLen = nodes.length;
					nodeIdx < nodeLen;
					nodeIdx++
				) {
					const n = nodes[nodeIdx];
					if (id === n.id) {
						node = n;
						break;
					}
				}
			}
			onSelectNodeRef.current(node);
		},
		[nodes],
	);

	const openViewColumnMetadata = useCallback(
		(payload: MetamodelColumnDetails) => {
			onViewColumnMetadataRef.current?.(payload);
		},
		[],
	);

	/**
	 * Centers a table, zooming in to {@link FOCUS_ZOOM} when the view is
	 * further out, so its names can be read.
	 *
	 * @returns Whether the table is on the canvas and was centered.
	 */
	const focusTable = useCallback(
		(nodeId: string): boolean => {
			const table = flowInstance?.getNode(nodeId);
			if (!table) {
				return false;
			}
			void flowInstance.setCenter(
				table.position.x + (table.measured?.width ?? 0) / 2,
				table.position.y + (table.measured?.height ?? 0) / 2,
				{
					duration: 120,
					zoom: Math.max(flowInstance.getZoom(), FOCUS_ZOOM),
				},
			);
			return true;
		},
		[flowInstance],
	);

	const selectedNodeId = selectedNode?.id ?? null;

	const contextValue = useMemo<MetamodelContextType>(
		() => ({
			selectedNodeId: selectedNodeId,
			onSelectNodeId: onSelectNodeId,
			searchTerm: effectiveSearchTerm,
			isInteractive: isInteractive,
			updateData: updateData,
			isEditable: isEditable,
			openEditForColumn: openEditForColumn,
			openEditTable: openEditTable,
			openViewColumnMetadata: hasColumnDetails
				? openViewColumnMetadata
				: undefined,
			drawsSummaries: drawsSummaries,
		}),
		[
			selectedNodeId,
			onSelectNodeId,
			effectiveSearchTerm,
			isInteractive,
			updateData,
			isEditable,
			openEditForColumn,
			openEditTable,
			hasColumnDetails,
			openViewColumnMetadata,
			drawsSummaries,
		],
	);

	useEffect(() => {
		if (resetKeyRef.current !== null && resetKeyRef.current !== resetKey) {
			const sourceKey = String(dataSourceId ?? "default");
			isInitialMount.current[sourceKey] = false;

			// Force position sync: nodeIdsEqual only checks IDs, so a reset
			// that restores original positions (same IDs, different coords) would
			// otherwise be silently skipped by the !isEditable effect below.
			const nextNodes = (nodes || []).map(toCanvasNode);
			const nextEdges = edges || [];
			setData({ nodes: nextNodes, edges: nextEdges });
			setFlowNodes(nextNodes);
			setFlowEdges(nextEdges);

			// fit the view again once the reset tables are drawn
			isFittedRef.current = false;
		}
		resetKeyRef.current = resetKey ?? null;
	}, [
		resetKey,
		dataSourceId,
		nodes,
		edges,
		toCanvasNode,
		setFlowNodes,
		setFlowEdges,
	]);

	useEffect(() => {
		if (isEditable) {
			return;
		}

		const nextNodes = (nodes || []).map(toCanvasNode);
		const nextEdges = edges || [];

		setData((prev) => {
			if (
				nodeIdsEqual(prev.nodes || [], nextNodes) &&
				edgeIdsEqual(prev.edges || [], nextEdges)
			) {
				return prev;
			}

			return { nodes: nextNodes, edges: nextEdges };
		});

		setFlowNodes((prev) =>
			nodeIdsEqual(prev || [], nextNodes) ? prev : nextNodes,
		);
		setFlowEdges((prev) =>
			edgeIdsEqual(prev || [], nextEdges) ? prev : nextEdges,
		);
	}, [nodes, edges, isEditable, toCanvasNode, setFlowNodes, setFlowEdges]);

	useEffect(() => {
		if (!isEditable) {
			return;
		}

		const sourceKey =
			dataSourceId !== undefined ? String(dataSourceId) : "default";

		const dataSourceChanged =
			currentDataSourceRef.current !== undefined &&
			currentDataSourceRef.current !== sourceKey;

		const propsChanged =
			!haveSameTables(nodes, lastPropsRef.current.nodes) ||
			!haveSameLinks(edges, lastPropsRef.current.edges);

		if (dataSourceChanged) {
			currentDataSourceRef.current = sourceKey;
			isInitialMount.current[sourceKey] = false;
		} else {
			currentDataSourceRef.current = sourceKey;
		}

		if (
			!isInitialMount.current[sourceKey] ||
			(dataSourceChanged && propsChanged)
		) {
			const nextNodes = (nodes ?? []).map(toCanvasNode);
			const nextEdges = edges ?? [];

			setData({ nodes: nextNodes, edges: nextEdges });
			setFlowNodes(nextNodes);
			setFlowEdges(nextEdges);

			lastPropsRef.current = { nodes: nodes ?? [], edges: nextEdges };

			if (onMetaModelUpdate && nextNodes.length > 0) {
				onMetaModelUpdate(nextNodes);
			}

			isInitialMount.current[sourceKey] = true;
		} else if (propsChanged) {
			const nextNodes = (nodes || []).map(toCanvasNode);
			const nextEdges = edges || [];

			setFlowNodes((prev) =>
				nodeIdsEqual(prev, nextNodes) ? prev : nextNodes,
			);
			setFlowEdges((prev) =>
				edgeIdsEqual(prev, nextEdges) ? prev : nextEdges,
			);
			setData((prev) => ({
				nodes: nodeIdsEqual(prev.nodes, nextNodes)
					? prev.nodes
					: nextNodes,
				edges: edgeIdsEqual(prev.edges, nextEdges)
					? prev.edges
					: nextEdges,
			}));

			lastPropsRef.current = { nodes: nodes || [], edges: nextEdges };
		}
	}, [
		nodes,
		edges,
		isEditable,
		dataSourceId,
		toCanvasNode,
		setFlowNodes,
		setFlowEdges,
		onMetaModelUpdate,
	]);

	useEffect(() => {
		if (isEditable) {
			setAvailableColumnNames(columnOptions || []);
		} else {
			setAvailableColumnNames([]);
		}
	}, [columnOptions, isEditable]);

	// fits the view to every table, zooming out as far as that takes, when
	// tables are first drawn and after a reset
	useEffect(() => {
		if (flowNodes.length === 0) {
			isFittedRef.current = false;
			return;
		}
		if (isFittedRef.current || !flowInstance) {
			return;
		}
		isFittedRef.current = true;

		const zoomFloor = getMinZoom(getTablesExtent(flowNodes));
		setMinZoom(zoomFloor);
		void flowInstance.fitView({
			padding: FIT_PADDING,
			maxZoom: FIT_MAX_ZOOM,
			minZoom: zoomFloor,
		});
	}, [flowNodes, flowInstance]);

	useEffect(() => {
		if (searchMatchIndex < searchMatches.length) {
			return;
		}

		setSearchMatchIndex(0);
	}, [searchMatchIndex, searchMatches.length]);

	useEffect(() => {
		if (lastEmittedSearchMatchRef.current !== activeSearchMatchKey) {
			lastEmittedSearchMatchRef.current = activeSearchMatchKey;
			onSearchMatchChange?.(activeSearchMatch);
		}
	}, [activeSearchMatch, activeSearchMatchKey, onSearchMatchChange]);

	useEffect(() => {
		if (!activeSearchMatch || !activeSearchMatchKey) {
			lastFocusedSearchMatchRef.current = null;
			return;
		}

		if (lastFocusedSearchMatchRef.current === activeSearchMatchKey) {
			return;
		}
		lastFocusedSearchMatchRef.current = activeSearchMatchKey;

		onSelectNodeId(activeSearchMatch.nodeId);
		focusTable(activeSearchMatch.nodeId);
	}, [activeSearchMatch, activeSearchMatchKey, onSelectNodeId, focusTable]);

	useEffect(() => {
		if (!autoFocusSelectedNode || !selectedNode?.id) {
			lastAutoFocusedSelectedNodeRef.current = null;
			return;
		}

		if (lastAutoFocusedSelectedNodeRef.current === selectedNode.id) {
			return;
		}

		// the table may not be on the canvas yet; this runs again when it is
		if (!flowNodes.some((node) => node.id === selectedNode.id)) {
			return;
		}

		if (focusTable(selectedNode.id)) {
			lastAutoFocusedSelectedNodeRef.current = selectedNode.id;
		}
	}, [autoFocusSelectedNode, selectedNode?.id, flowNodes, focusTable]);

	return (
		<MetamodelContext.Provider value={contextValue}>
			<div className="relative h-full w-full">
				{showSearch ? (
					<div className="absolute top-3 left-3 z-20 w-[min(32rem,calc(100%-1.5rem))]">
						<Input
							value={effectiveSearchTerm}
							onChange={(e) => {
								const value = e.target.value;
								if (onSearchValueChange) {
									onSearchValueChange(value);
								} else {
									setInternalSearchTerm(value);
								}
								setSearchMatchIndex(0);
							}}
							onKeyDown={(e) => {
								if (
									e.key !== "Enter" ||
									searchMatches.length === 0
								) {
									return;
								}

								e.preventDefault();
								setSearchMatchIndex((current) => {
									if (e.shiftKey) {
										return (
											(current -
												1 +
												searchMatches.length) %
											searchMatches.length
										);
									}

									return (current + 1) % searchMatches.length;
								});
							}}
							className="bg-background/95 supports-[backdrop-filter]:bg-background/85 shadow-sm backdrop-blur"
							placeholder="Search table or column..."
							data-testid={searchInputTestId}
						/>
					</div>
				) : null}
				<ReactFlow
					nodes={flowNodes}
					edges={flowEdges}
					colorMode={isDarkTheme ? "dark" : "light"}
					nodeTypes={nodeTypes}
					edgeTypes={edgeTypes}
					onInit={(instance) => setFlowInstance(instance)}
					onlyRenderVisibleElements={true}
					minZoom={minZoom}
					onNodesChange={onFlowNodesChange}
					onNodeDragStop={handleNodeDragStop}
					onEdgesChange={onFlowEdgesChange}
					defaultViewport={DEFAULT_VIEWPORT}
				>
					<MiniMap
						pannable
						zoomable
						className="border-border bg-card rounded-md border"
					/>
					<Controls
						showInteractive={false}
						fitViewOptions={CONTROLS_FIT_OPTIONS}
						className="border-border bg-card text-foreground rounded-md border shadow-sm"
					/>
				</ReactFlow>

				{callback && (
					<div className="absolute bottom-4 left-4 z-10">
						<Button
							onClick={onSubmit}
							data-testid="metamodel-apply-btn"
							variant="default"
							className="shadow-lg"
						>
							Apply
						</Button>
					</div>
				)}
			</div>

			<Editmetamodel
				open={openEditColumnModal}
				onClose={closeEditModal}
				isEdit={true}
				initialName={columnToEdit?.name ?? ""}
				initialType={columnToEdit?.type ?? ""}
				initialRawType={columnToEdit?.rawType}
				initialDescription={columnToEdit?.description ?? ""}
				initialLogicalNames={columnToEdit?.logicalNames ?? []}
				existingColumnNames={existingColumnNames}
				onSave={(p) =>
					applyColumnEdit(
						p as {
							name?: string;
							type?: string;
							description?: string;
							logicalNames?: string[];
						},
					)
				}
			/>

			<EditTable
				open={openEditTableModal}
				onClose={closeEditTableModal}
				node={
					tableToEdit
						? data.nodes.find((n) => n.id === tableToEdit.nodeId)
						: null
				}
				columnOptions={availableColumnNames}
				initialAlias={
					tableToEdit
						? (data.nodes.find((n) => n.id === tableToEdit.nodeId)
								?.data?.name ?? "")
						: ""
				}
				onSave={({ nodeId, names, description, alias }) => {
					applyReplaceColumnsForNode(nodeId, {
						names,
						description,
						alias,
					});
					closeEditTableModal();
				}}
			/>
		</MetamodelContext.Provider>
	);
};
