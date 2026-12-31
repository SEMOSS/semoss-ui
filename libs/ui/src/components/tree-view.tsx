import { ChevronDownIcon, ChevronRightIcon } from "lucide-react";
import React, {
	createContext,
	type ReactNode,
	useContext,
	useRef,
} from "react";
import { Spinner } from "@/components/spinner";
import { cn } from "@/lib/utils";

/** Two clicks on a label this close together are a double-click, not two selects. */
const DOUBLE_CLICK_MS = 250;

interface TreeViewContextProps<T = unknown> {
	expanded: string[];
	onExpandChange?: (expanded: string[]) => void;
	onItemSelect?: (item: T) => void;
	onItemDoubleClick?: (item: T) => void;
}

const TreeViewContext = createContext<TreeViewContextProps | null>(null);

const DepthContext = createContext(0);

/** The space before a row's chevron slot, in px: 16 for each level it is nested, plus the row's own 4. */
const rowIndent = (depth: number) => depth * 16 + 4;

/** Reads the nearest `TreeView`'s expansion and selection handlers; throws outside one. */
function useTreeView<T>() {
	const context = useContext(
		TreeViewContext,
	) as TreeViewContextProps<T> | null;
	if (!context) {
		throw new Error("useTreeView must be used within a TreeView.");
	}

	return context;
}

/** Props for `TreeView`: controlled `expanded` ids and the item callbacks. */
interface TreeViewProps<T = unknown>
	extends React.HTMLAttributes<HTMLDivElement> {
	onItemSelect?: (item: T) => void;
	onItemDoubleClick?: (item: T) => void;
	expanded: string[];
	onExpandChange: (expanded: string[]) => void;
}

/**
 * A controlled tree of `TreeViewItem`s, its rows 1px apart. The host owns which ids are
 * expanded, so it can load children lazily and persist expansion.
 */
function TreeView<T>({
	children,
	className,
	onItemSelect = () => null,
	onItemDoubleClick,
	expanded,
	onExpandChange,
	...otherProps
}: TreeViewProps<T>) {
	return (
		<TreeViewContext.Provider
			value={{
				expanded: expanded,
				onItemSelect: onItemSelect as (item: unknown) => void,
				onItemDoubleClick: onItemDoubleClick as
					| ((item: unknown) => void)
					| undefined,
				onExpandChange: onExpandChange,
			}}
		>
			<div
				role="tree"
				data-slot="tree-view"
				className={cn(
					"m-0 flex list-none flex-col gap-px p-0",
					className,
				)}
				tabIndex={0}
				{...otherProps}
			>
				{children}
			</div>
		</TreeViewContext.Provider>
	);
}

/** Props for `TreeViewItem`: its id (also its expansion key), label, and payload `item`. */
interface TreeViewItemProps<T = unknown>
	extends React.HTMLAttributes<HTMLLIElement> {
	id: string;
	label: ReactNode;
	item: T;
	loading?: boolean;
	/** An icon after the chevron slot; `chart-3` on a folder (an item with children), muted otherwise. */
	leadingIcon?: ReactNode;
	/**
	 * An icon in the chevron slot of an item with no children. For a tree whose
	 * folders show only a chevron, so a file's name lines up with the folder
	 * names beside it.
	 */
	leafIcon?: ReactNode;
	/** Marks the row as the current one: a `muted` fill, medium text, and `aria-selected`. */
	selected?: boolean;
	/**
	 * Classes for the item's own row: its chevron or leading icon and its
	 * label, without its children. Use it for a state the whole row shows, such
	 * as being selected; `className` styles the item and its children together.
	 */
	rowClassName?: string;
	/** Accessible name of the chevron while the item is collapsed. */
	expandLabel?: string;
	/** Accessible name of the chevron while the item is expanded. */
	collapseLabel?: string;
}

/**
 * One node of a `TreeView`: the board's `rounded-xl` row, 6px by 8px inside, indented 16px per
 * level; a 16px chevron slot, which holds `leafIcon` on an item with no children, then the
 * optional icon and the label. Hover is a faint `muted` wash (5% grey in both themes, hence
 * `muted/40` light and `muted/20` dark), selected the full `muted` fill. Children render
 * indented below it when expanded. A quick second click is a double-click and replaces the
 * select.
 */
const TreeViewItem = React.forwardRef(function TreeViewItem<T>(
	{
		id,
		label,
		children,
		className,
		item,
		loading,
		leadingIcon,
		leafIcon,
		rowClassName,
		selected,
		expandLabel = "Expand",
		collapseLabel = "Collapse",
		...otherProps
	}: TreeViewItemProps<T>,
	ref: React.ForwardedRef<HTMLLIElement>,
) {
	const treeView = useTreeView<T>();
	const depth = useContext(DepthContext);
	const lastClickRef = useRef<number>(0);

	const isExpanded = treeView.expanded.includes(id);
	const hasChildren = React.Children.count(children) > 0;

	const handleItemToggle = (event: React.MouseEvent<HTMLButtonElement>) => {
		event.stopPropagation();
		// keyboard focus stays on the chevron, even in browsers that do not
		// focus a clicked button, so the next key acts on this item
		if (document.activeElement !== event.currentTarget) {
			event.currentTarget.focus({ preventScroll: true });
		}
		if (loading) {
			return;
		}
		if (isExpanded) {
			treeView.onExpandChange?.(
				treeView.expanded.filter((e) => e !== id),
			);
		} else {
			treeView.onExpandChange?.([...treeView.expanded, id]);
		}
	};

	const handleItemClick = (event: React.MouseEvent<HTMLDivElement>) => {
		event.stopPropagation();
		// a click leaves keyboard focus on the row, as in a native tree, so the
		// next key acts on the row that was clicked
		if (!event.currentTarget.contains(document.activeElement)) {
			event.currentTarget.focus({ preventScroll: true });
		}
		const now = Date.now();
		const isDoubleClick = now - lastClickRef.current < DOUBLE_CLICK_MS;
		lastClickRef.current = isDoubleClick ? 0 : now;
		// a double-click replaces the second click's select — otherwise a
		// folder that double-click re-roots would also re-toggle its expansion
		if (isDoubleClick && treeView.onItemDoubleClick) {
			treeView.onItemDoubleClick(item);
			return;
		}
		treeView.onItemSelect?.(item);
	};

	return (
		<li
			ref={ref}
			id={id}
			role="treeitem"
			data-slot="tree-view-item"
			aria-expanded={hasChildren ? isExpanded : undefined}
			aria-selected={selected}
			className={cn("flex flex-col gap-px", className)}
			tabIndex={-1}
			{...otherProps}
		>
			<div
				data-slot="tree-view-row"
				data-selected={selected || undefined}
				className={cn(
					"hover:bg-muted/40 dark:hover:bg-muted/20 data-selected:bg-muted has-[[data-slot=tree-view-label]:focus-visible]:ring-ring has-[[data-slot=tree-view-label]:focus-visible]:ring-offset-background flex w-full cursor-pointer items-center gap-1 rounded-xl py-1.5 pe-2 text-sm leading-5 transition-[color,background-color,box-shadow] has-[[data-slot=tree-view-label]:focus-visible]:ring-2 has-[[data-slot=tree-view-label]:focus-visible]:ring-offset-2 data-selected:font-medium",
					rowClassName,
				)}
				// `paddingInlineStart` flips with writing direction so the
				// nested-item indent ends up on the leading edge in both LTR
				// and RTL (vs. `paddingLeft` which is physical).
				style={{ paddingInlineStart: rowIndent(depth) }}
			>
				{hasChildren ? (
					<button
						type="button"
						data-slot="tree-view-toggle"
						className="text-muted-foreground hover:bg-muted flex size-4 shrink-0 cursor-pointer items-center justify-center rounded-sm"
						// a native button already turns Enter and Space into a click
						onClick={handleItemToggle}
						aria-label={isExpanded ? collapseLabel : expandLabel}
						// not `disabled`: a disabled button drops keyboard focus
						// while the item's children load
						aria-disabled={loading || undefined}
					>
						{loading ? (
							<Spinner className="size-3.5" />
						) : isExpanded ? (
							<ChevronDownIcon className="size-3.5" />
						) : (
							<ChevronRightIcon className="size-3.5 rtl:-scale-x-100" />
						)}
					</button>
				) : (
					<div
						data-slot="tree-view-leaf-icon"
						className="text-muted-foreground flex size-4 shrink-0 items-center justify-center [&_svg:not([class*='size-'])]:size-4"
					>
						{leafIcon}
					</div>
				)}
				{leadingIcon && (
					<div
						data-slot="tree-view-icon"
						className={cn(
							"flex size-4 shrink-0 items-center justify-center [&_svg:not([class*='size-'])]:size-4",
							hasChildren
								? "text-chart-3"
								: "text-muted-foreground",
						)}
					>
						{leadingIcon}
					</div>
				)}

				{/* biome-ignore lint/a11y/useSemanticElements: the label can hold any content, including interactive nodes a <button> may not contain */}
				<div
					role="button"
					tabIndex={0}
					data-slot="tree-view-label"
					className="w-full min-w-0 truncate outline-none"
					onClick={handleItemClick}
					onKeyDown={(e) => {
						if (e.key === "Enter" || e.key === " ") {
							treeView.onItemSelect?.(item);
						}
					}}
				>
					{label}
				</div>
			</div>
			{isExpanded && hasChildren && (
				<DepthContext.Provider value={depth + 1}>
					<ul
						data-slot="tree-view-group"
						className="flex flex-col gap-px"
					>
						{children}
					</ul>
				</DepthContext.Provider>
			)}
		</li>
	);
}) as <T>(
	props: TreeViewItemProps<T> & React.RefAttributes<HTMLLIElement>,
) => React.ReactElement | null;

/** Props for `TreeViewNote`: its text as `children`, and any `li` attribute. */
type TreeViewNoteProps = React.LiHTMLAttributes<HTMLLIElement>;

/**
 * A muted line of text among an item's children, such as that a folder is empty. It starts where
 * a child's name would, at any depth. It is not an item: it cannot be focused or selected.
 */
function TreeViewNote({
	children,
	className,
	style,
	...otherProps
}: TreeViewNoteProps) {
	const depth = useContext(DepthContext);

	return (
		<li
			role="none"
			data-slot="tree-view-note"
			className={cn(
				"text-muted-foreground flex items-center gap-1 py-1.5 pe-2 text-xs",
				className,
			)}
			style={{ paddingInlineStart: rowIndent(depth), ...style }}
			{...otherProps}
		>
			{/* the chevron slot of a row, left empty so the text lines up with the names */}
			<span aria-hidden className="size-4 shrink-0" />
			{children}
		</li>
	);
}

export type { TreeViewItemProps, TreeViewNoteProps, TreeViewProps };
export { TreeView, TreeViewItem, TreeViewNote, useTreeView };
