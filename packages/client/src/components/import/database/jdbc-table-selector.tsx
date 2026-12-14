import type { LucideIcon } from "lucide-react";
import { Database, Eye, Table2 } from "lucide-react";
import { useEffect, useId, useState } from "react";
import { ImportActions, ImportSection } from "@semoss/shared";
import { Badge } from "@semoss/ui/badge";
import { Button } from "@semoss/ui/button";
import { Card, CardContent, CardDescription, CardTitle } from "@semoss/ui/card";
import { Checkbox } from "@semoss/ui/checkbox";
import {
	DialogDescription,
	DialogFooter,
	DialogHeader,
	DialogTitle,
} from "@semoss/ui/dialog";
import { Label } from "@semoss/ui/label";
import { SearchInput } from "@semoss/ui/search-input";
import { Separator } from "@semoss/ui/separator";
import { Muted } from "@semoss/ui/typography";

interface TableViewSelectorProps {
	/** Tables the connection found; all start selected. */
	tables?: string[];
	/** Views the connection found; all start selected. */
	views?: string[];
	/** Called with the chosen tables and views. */
	onApply: (selection: { tables: string[]; views: string[] }) => void;
	/** Called to close without applying. */
	onClose: () => void;
}

/**
 * The content of the JDBC "Select Tables and Views" dialog: one glass section per Tables and
 * Views, each with count badges, a search and a select-all, then Close or Apply. With nothing
 * found it asks whether to continue with an empty metamodel instead.
 */
export const TableViewSelector = ({
	tables = [],
	views = [],
	onApply,
	onClose,
}: TableViewSelectorProps) => {
	const idPrefix = useId();
	const [tableSearch, setTableSearch] = useState("");
	const [viewSearch, setViewSearch] = useState("");
	const [selectedTables, setSelectedTables] = useState<string[]>([]);
	const [selectedViews, setSelectedViews] = useState<string[]>([]);

	const filteredTables = tables.filter((t) =>
		t.toLowerCase().includes(tableSearch.toLowerCase()),
	);
	const filteredViews = views.filter((v) =>
		v.toLowerCase().includes(viewSearch.toLowerCase()),
	);
	const hasTables = tables.length > 0;
	const hasViews = views.length > 0;
	const hasNoTablesOrViews = tables.length === 0 && views.length === 0;
	const isApplyDisabled =
		selectedTables.length === 0 && selectedViews.length === 0;
	const totalSelectedCount = selectedTables.length + selectedViews.length;
	const areAllFilteredTablesSelected =
		filteredTables.length > 0 &&
		filteredTables.every((table) => selectedTables.includes(table));
	const areAllFilteredViewsSelected =
		filteredViews.length > 0 &&
		filteredViews.every((view) => selectedViews.includes(view));

	const getOptionId = (
		type: "tables" | "views",
		name: string,
		index: number,
	) => {
		const cleanName = name
			.toLowerCase()
			.replace(/[^a-z0-9-_]/g, "-")
			.replace(/-+/g, "-");

		return `${idPrefix}-${type}-${cleanName}-${index}`;
	};

	useEffect(() => {
		setSelectedTables((prev) =>
			prev.length === 0 ? tables : prev.filter((t) => tables.includes(t)),
		);
		setSelectedViews((prev) =>
			prev.length === 0 ? views : prev.filter((v) => views.includes(v)),
		);
	}, [tables, views]);

	const handleSelectAll = (type: "tables" | "views", checked: boolean) => {
		if (type === "tables") {
			setSelectedTables((prev) =>
				checked
					? Array.from(new Set([...prev, ...filteredTables]))
					: prev.filter((table) => !filteredTables.includes(table)),
			);
			return;
		}

		setSelectedViews((prev) =>
			checked
				? Array.from(new Set([...prev, ...filteredViews]))
				: prev.filter((view) => !filteredViews.includes(view)),
		);
	};

	const handleSelectItem = (
		type: "tables" | "views",
		name: string,
		checked: boolean,
	) => {
		if (type === "tables") {
			setSelectedTables((prev) =>
				checked
					? Array.from(new Set([...prev, name]))
					: prev.filter((t) => t !== name),
			);
			return;
		}

		setSelectedViews((prev) =>
			checked
				? Array.from(new Set([...prev, name]))
				: prev.filter((v) => v !== name),
		);
	};

	const handleApply = () => {
		onApply({
			tables: selectedTables,
			views: selectedViews,
		});
	};

	const renderEntityPanel = ({
		type,
		title,
		icon: Icon,
		items,
		filteredItems,
		search,
		setSearch,
		selectedItems,
		hasData,
		areAllFilteredSelected,
		searchPlaceholder,
		selectAllId,
		selectAllTestId,
		itemTestPrefix,
		emptyMessage,
	}: {
		type: "tables" | "views";
		title: string;
		icon: LucideIcon;
		items: string[];
		filteredItems: string[];
		search: string;
		setSearch: (value: string) => void;
		selectedItems: string[];
		hasData: boolean;
		areAllFilteredSelected: boolean;
		searchPlaceholder: string;
		selectAllId: string;
		selectAllTestId: string;
		itemTestPrefix: string;
		emptyMessage: string;
	}) => {
		return (
			<ImportSection
				title={
					<span className="flex items-center gap-2">
						<Icon className="size-4" aria-hidden="true" />
						{title}
					</span>
				}
				action={
					<div className="flex flex-wrap items-center gap-1">
						<Badge variant="outline">{items.length} total</Badge>
						<Badge variant="outline">
							{filteredItems.length} visible
						</Badge>
						<Badge variant="outline">
							{selectedItems.length} selected
						</Badge>
					</div>
				}
			>
				{hasData ? (
					<>
						<SearchInput
							placeholder={searchPlaceholder}
							aria-label={searchPlaceholder}
							value={search}
							onValueChange={setSearch}
							delay={0}
							data-testid={`search-${type}-input`}
						/>
						<div className="flex flex-col gap-3">
							<div className="flex items-center gap-2">
								<Checkbox
									id={selectAllId}
									checked={areAllFilteredSelected}
									onCheckedChange={(checked) =>
										handleSelectAll(
											type,
											checked as boolean,
										)
									}
									data-testid={selectAllTestId}
								/>
								<Label
									htmlFor={selectAllId}
									className="cursor-pointer"
								>
									Select all visible {title.toLowerCase()}
								</Label>
							</div>

							{filteredItems.map((item, index) => (
								<div
									key={item}
									className="flex items-center gap-2"
								>
									<Checkbox
										id={getOptionId(type, item, index)}
										checked={selectedItems.includes(item)}
										onCheckedChange={(checked) =>
											handleSelectItem(
												type,
												item,
												checked as boolean,
											)
										}
										data-testid={`${itemTestPrefix}-${item}`}
									/>
									<Label
										htmlFor={getOptionId(type, item, index)}
										className="min-w-0 cursor-pointer truncate font-normal"
										title={item}
									>
										{item}
									</Label>
								</div>
							))}

							{filteredItems.length === 0 && (
								<Muted className="py-4 text-center">
									{emptyMessage}
								</Muted>
							)}
						</div>
					</>
				) : null}
			</ImportSection>
		);
	};

	if (hasNoTablesOrViews) {
		return (
			<div className="flex flex-col gap-4 p-6">
				<DialogHeader className="text-left">
					<DialogTitle className="text-base leading-6 font-medium">
						External Database Connection
					</DialogTitle>
				</DialogHeader>

				<Card className="border-border/70">
					<CardContent className="p-6 text-center">
						<Database className="text-primary mx-auto mb-3 size-8" />
						<CardTitle className="text-base">
							Connection was successful
						</CardTitle>
						<CardDescription className="mt-2 text-base">
							No tables or views were found. Continue with an
							empty metamodel upload?
						</CardDescription>
					</CardContent>
				</Card>

				<DialogFooter>
					<Button
						variant="ghost"
						onClick={onClose}
						data-testid="model-upload-empty-no-button"
					>
						No
					</Button>
					<Button
						variant="default"
						onClick={handleApply}
						data-testid="model-upload-empty-yes-button"
					>
						Yes, Continue
					</Button>
				</DialogFooter>
			</div>
		);
	}

	const tablesPanel = renderEntityPanel({
		type: "tables",
		title: "Tables",
		icon: Table2,
		items: tables,
		filteredItems: filteredTables,
		search: tableSearch,
		setSearch: setTableSearch,
		selectedItems: selectedTables,
		hasData: hasTables,
		areAllFilteredSelected: areAllFilteredTablesSelected,
		searchPlaceholder: "Search tables...",
		selectAllId: `${idPrefix}-select-all-tables`,
		selectAllTestId: "select-all-tables-checkbox",
		itemTestPrefix: "table-checkbox",
		emptyMessage: "No tables found for this search.",
	});

	const viewsPanel = renderEntityPanel({
		type: "views",
		title: "Views",
		icon: Eye,
		items: views,
		filteredItems: filteredViews,
		search: viewSearch,
		setSearch: setViewSearch,
		selectedItems: selectedViews,
		hasData: hasViews,
		areAllFilteredSelected: areAllFilteredViewsSelected,
		searchPlaceholder: "Search views...",
		selectAllId: `${idPrefix}-select-all-views`,
		selectAllTestId: "select-all-views-checkbox",
		itemTestPrefix: "view-checkbox",
		emptyMessage: "No views found for this search.",
	});

	return (
		<div className="flex h-full min-h-0 flex-col gap-4 p-6">
			<DialogHeader className="text-start">
				<div className="flex items-center justify-between gap-3">
					<DialogTitle>Select Tables and Views</DialogTitle>
					<Badge variant="outline">
						{totalSelectedCount} selected
					</Badge>
				</div>
				<DialogDescription>
					Choose the tables and views to import. By default, all
					available items are selected.
				</DialogDescription>
			</DialogHeader>

			<Separator />

			<div className="flex min-h-0 flex-1 flex-col gap-3 overflow-y-auto">
				{tablesPanel}
				{viewsPanel}
			</div>

			<Separator />

			<ImportActions
				note={
					isApplyDisabled
						? "Select at least one table or view to continue."
						: undefined
				}
			>
				<Button
					variant="ghost"
					onClick={onClose}
					data-testid="model-upload-close-button"
				>
					Close
				</Button>
				<Button
					disabled={isApplyDisabled}
					onClick={handleApply}
					data-testid="model-upload-submit-button"
				>
					Apply
				</Button>
			</ImportActions>
		</div>
	);
};
