import {
	ChevronDown,
	ChevronRight,
	ChevronsDownUp,
	ChevronsUpDown,
} from "lucide-react";
import { useEffect, useMemo, useState } from "react";
import { Button } from "@semoss/ui/button";
import { Tooltip, TooltipContent, TooltipTrigger } from "@semoss/ui/tooltip";

interface JsonValueViewerProps {
	value: unknown;
	/**
	 * Controlled expand-all state. When provided, the viewer uses this value
	 * instead of its internal state and the caller is responsible for toggling
	 * via its own UI (typically combined with `hideToggle`).
	 */
	expandAll?: boolean;
	/** Hide the built-in absolute-positioned expand-all toggle. */
	hideToggle?: boolean;
	/**
	 * Reserve a stable height equal to the fully-expanded layout so the viewer
	 * doesn't grow/shrink as sections are toggled. Caps at 60vh and scrolls
	 * beyond. When false (default), the viewer grows with its current content
	 * and relies on the parent container for overflow.
	 */
	fixedHeight?: boolean;
}

interface JsonTreeNodeProps {
	value: unknown;
	isChild?: boolean;
	expandAll?: boolean;
	parentRefs: object[];
}

const isObjectValue = (
	value: unknown,
): value is Record<string, unknown> | unknown[] => {
	return value !== null && typeof value === "object";
};

const renderPrimitive = (value: unknown) => {
	if (value === null) return <span className="text-info">null</span>;
	if (typeof value === "string")
		return <span className="text-destructive">"{value}"</span>;
	if (typeof value === "number")
		return <span className="text-success">{value}</span>;
	if (typeof value === "boolean")
		return <span className="text-info">{value.toString()}</span>;
	return <span className="text-muted-foreground">{`${value}`}</span>;
};

const JsonTreeNode = ({
	value,
	isChild = false,
	expandAll,
	parentRefs,
}: JsonTreeNodeProps) => {
	const isExpandable = isObjectValue(value);
	const isCircular = isExpandable && parentRefs.includes(value);
	const [isExpanded, setIsExpanded] = useState(
		!isChild || expandAll === true,
	);

	useEffect(() => {
		if (expandAll !== undefined && isExpandable && isChild) {
			setIsExpanded(expandAll);
		}
	}, [expandAll, isExpandable, isChild]);

	if (!isExpandable) {
		return <span>{renderPrimitive(value)}</span>;
	}

	if (isCircular) {
		return <span className="text-muted-foreground">"[Circular]"</span>;
	}

	const isArray = Array.isArray(value);
	const entries = Object.entries(value);
	const isEmpty = entries.length === 0;
	const nextParentRefs = [...parentRefs, value];

	if (isEmpty) {
		return <span className="text-primary">{isArray ? "[]" : "{}"}</span>;
	}

	return (
		<div className={isChild ? "ml-3" : "ml-0"}>
			<div className="flex items-center">
				{isChild && (
					<button
						type="button"
						aria-label={
							isExpanded
								? "Collapse JSON node"
								: "Expand JSON node"
						}
						className="text-muted-foreground hover:bg-muted hover:text-foreground mr-1 inline-flex items-center rounded-sm p-0.5 [&>svg]:size-4"
						onClick={() => setIsExpanded((previous) => !previous)}
					>
						{isExpanded ? <ChevronDown /> : <ChevronRight />}
					</button>
				)}
				<span className="text-primary">{isArray ? "[" : "{"}</span>
				{isChild && !isExpanded && (
					<span className="text-primary">
						{isArray ? "...]" : "...}"}
					</span>
				)}
			</div>
			{isExpanded && (
				<div className={isChild ? "" : "ml-4"}>
					{entries.map(([entryKey, entryValue]) => (
						<div
							key={entryKey}
							className={isChild ? "ml-4" : "ml-0"}
						>
							{isArray ? (
								<>
									<span className="text-muted-foreground">
										{entryKey}
									</span>
									:{" "}
								</>
							) : (
								<>
									<span className="text-primary">
										"{entryKey}"
									</span>
									:{" "}
								</>
							)}
							<JsonTreeNode
								value={entryValue}
								isChild
								expandAll={expandAll}
								parentRefs={nextParentRefs}
							/>
						</div>
					))}
				</div>
			)}
			{isExpanded && (
				<div className="text-primary">{isArray ? "]" : "}"}</div>
			)}
		</div>
	);
};

const hasNestedObject = (value: unknown): boolean => {
	if (!isObjectValue(value)) return false;
	return Object.values(value).some(isObjectValue);
};

// Matches the viewer's `text-sm leading-[1.4]` rendering.
export const JSON_VIEWER_LINE_HEIGHT_PX = 18.2;
const LINE_HEIGHT_PX = JSON_VIEWER_LINE_HEIGHT_PX;

export const countExpandedJsonLines = (
	value: unknown,
	seen: Set<object> = new Set(),
): number => {
	if (!isObjectValue(value)) return 1;
	if (seen.has(value)) return 1;
	const entries = Object.entries(value);
	if (entries.length === 0) return 1;
	const nextSeen = new Set(seen);
	nextSeen.add(value);
	let total = 2;
	for (const [, child] of entries) {
		if (isObjectValue(child) && Object.entries(child).length > 0) {
			total += 1 + countExpandedJsonLines(child, nextSeen);
		} else {
			total += 1;
		}
	}
	return total;
};

export const JsonValueViewer = ({
	value,
	expandAll: controlledExpandAll,
	hideToggle,
	fixedHeight,
}: JsonValueViewerProps) => {
	const [internalExpandAll, setInternalExpandAll] = useState<
		boolean | undefined
	>(undefined);
	const isControlled = controlledExpandAll !== undefined;
	const expandAll = isControlled ? controlledExpandAll : internalExpandAll;
	const setExpandAll = setInternalExpandAll;
	const showToggle = useMemo(() => hasNestedObject(value), [value]);
	const renderToggle = showToggle && !hideToggle && !isControlled;
	const expandedHeightPx = useMemo(
		() => Math.ceil(countExpandedJsonLines(value) * LINE_HEIGHT_PX),
		[value],
	);

	if (value === null || typeof value === "undefined") {
		return (
			<span className="text-muted-foreground text-xs">{`${value}`}</span>
		);
	}

	if (typeof value !== "object") {
		return <span className="text-xs">{renderPrimitive(value)}</span>;
	}

	return (
		<div className="relative">
			{renderToggle && (
				<Tooltip>
					<TooltipTrigger
						render={
							<Button
								variant="ghost"
								size="icon-sm"
								type="button"
								aria-label={
									expandAll
										? "Collapse all JSON nodes"
										: "Expand all JSON nodes"
								}
								className="bg-background/80 text-muted-foreground hover:bg-muted hover:text-foreground absolute top-0 right-0 z-10 inline-flex items-center rounded-sm p-1"
								onClick={() => setExpandAll((v) => !v)}
							/>
						}
					>
						{expandAll ? (
							<ChevronsDownUp className="size-3" />
						) : (
							<ChevronsUpDown className="size-3" />
						)}
					</TooltipTrigger>
					<TooltipContent
						sideOffset={4}
						className="max-w-xs break-words"
					>
						{expandAll ? "Collapse all" : "Expand all"}
					</TooltipContent>
				</Tooltip>
			)}
			<div
				className="text-foreground overflow-auto font-mono text-sm leading-[1.4]"
				style={
					fixedHeight
						? { height: `min(60vh, ${expandedHeightPx}px)` }
						: undefined
				}
			>
				<JsonTreeNode
					value={value}
					parentRefs={[]}
					expandAll={expandAll}
				/>
			</div>
		</div>
	);
};
