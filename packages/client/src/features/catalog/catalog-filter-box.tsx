import {
	ChevronDown,
	ChevronUp,
	Search as SearchIcon,
	SlidersHorizontal,
} from "lucide-react";
import { useCallback, useEffect, useMemo, useState } from "react";
import { useConfig, usePixel } from "@semoss/sdk/react";
import type { Engine, Project } from "@semoss/shared";
import { Badge } from "@semoss/ui/badge";
import { Button } from "@semoss/ui/button";
import {
	Collapsible,
	CollapsibleContent,
	CollapsibleTrigger,
} from "@semoss/ui/collapsible";
import {
	InputGroup,
	InputGroupAddon,
	InputGroupInput,
} from "@semoss/ui/input-group";
import { surfaceVariants } from "@semoss/ui/surface";
import { cn } from "@semoss/ui/utils";
import {
	formatToDataTestId,
	formatUnderscoreLabel,
	toTitleCase,
} from "@semoss/utility/text";
import {
	CATALOG_ACCESS_FILTERS,
	type CatalogAccessFilter,
	isProjectType,
} from "@/utility/catalog";

interface CatalogFilterboxProps {
	/** Determined to get filter keys for Engines/App */
	type: Engine["engine_type"] | Project["project_type"];
	/**
	 * Every project type the parent view lists, so the filter option counts are
	 * scoped to the same projects the view can show. Pass the same types the
	 * view's MyProjects call filters on - a view listing more than one type (for
	 * example App, which lists CODE and BLOCKS) would otherwise count metadata
	 * over the wrong set. Defaults to `[type]`. Ignored for engine types.
	 */
	projectTypes?: readonly Project["project_type"][];
	/** Currently selected filters (controlled from parent) */
	filters: Record<string, string[]>;
	/** Filters to hold in state at parent */
	onChange: (filters: Record<string, string[]>) => void;
	/**
	 * The access filters chosen, shown in an Access section above the metadata
	 * filters. Omit to hide the section, as on a view of what the user cannot
	 * access yet.
	 */
	access?: readonly CatalogAccessFilter[];
	/** Choose other access filters. Required with {@link access}. */
	onAccessChange?: (access: CatalogAccessFilter[]) => void;
}

const COLLAPSED_ITEM_LIMIT = 8;

/**
 * A catalog's filters, on the board's card panel: a header with the active count and Clear all,
 * the access filters when given, a filter search, then a section for each metadata key the
 * server marks filterable, its values as chips with how many resources have each. Open beside
 * the catalog on wide screens and folded away on narrow ones.
 */
export const CatalogFilterBox = (props: CatalogFilterboxProps) => {
	const { type, projectTypes, filters, onChange, access, onAccessChange } =
		props;

	const projectMetaKeys = useConfig(
		(state) => state.config?.projectMetaKeys ?? [],
	);
	const databaseMetaKeys = useConfig(
		(state) => state.config?.databaseMetaKeys ?? [],
	);

	const [filterSearch, setFilterSearch] = useState("");
	const [showCollapsible, setShowCollapsible] = useState<
		Record<string, boolean>
	>({});
	const [expandedSections, setExpandedSections] = useState<
		Record<string, boolean>
	>({});
	const [headerOpen, setHeaderOpen] = useState(false);
	const [isDesktopFilterLayout, setIsDesktopFilterLayout] = useState(false);

	const list = isProjectType(type) ? projectMetaKeys : databaseMetaKeys;

	const fieldList = list.filter((k) => {
		return (
			k.display_options === "single-checklist" ||
			k.display_options === "multi-checklist" ||
			k.display_options === "single-select" ||
			k.display_options === "multi-select" ||
			k.display_options === "single-typeahead" ||
			k.display_options === "multi-typeahead" ||
			k.display_options === "select-box"
		);
	});

	const fieldKeys = fieldList.map((k) => {
		if (!k.display_values) {
			return k.metakey;
		}
		return null;
	});

	fieldKeys.filter((v) => v);

	const [filterOptions, setFilterOptions] = useState<
		Record<string, { value: string; count: number }[]>
	>({});

	const [filterVisibility, setFilterVisibility] = useState(() => {
		return fieldList.reduce(
			(prev, current) => {
				prev[current.metakey] = {
					open: false,
					value: [],
					search: "",
				};

				return prev;
			},
			{} as Record<
				string,
				{ open: boolean; value: string[]; search: string }
			>,
		);
	});

	// Count total active filters
	const totalActiveFilters = useMemo(() => {
		return (
			Object.values(filterVisibility).reduce(
				(sum, fv) => sum + fv.value.length,
				0,
			) + (access?.length ?? 0)
		);
	}, [filterVisibility, access]);

	// Sync internal state with external filters prop
	useEffect(() => {
		setFilterVisibility((prev) => {
			const next = { ...prev };
			let hasChanges = false;

			// Update each field's value based on the filters prop
			Object.keys(next).forEach((key) => {
				const externalValue = filters[key] ?? [];
				const currentValue = next[key].value;

				// Only update if the values are different
				if (
					externalValue.length !== currentValue.length ||
					!externalValue.every((v) => currentValue.includes(v))
				) {
					next[key] = { ...next[key], value: externalValue };
					hasChanges = true;
				}
			});

			return hasChanges ? next : prev;
		});
	}, [filters]);

	const getCatalogFilters = usePixel<
		{
			METAKEY: string;
			METAVALUE: string;
			count: number;
		}[]
	>(
		fieldKeys.length > 0
			? isProjectType(type)
				? `GetProjectMetaValues(projectType=${JSON.stringify(
						projectTypes?.length ? [...projectTypes] : [type],
					)}, metaKeys=${JSON.stringify(
						fieldKeys.filter((mk) => mk),
					)});`
				: `GetEngineMetaValues( engineTypes=["${type}"], metaKeys = ${JSON.stringify(
						fieldKeys.filter((mk) => mk),
					)});`
			: "",
	);

	useEffect(() => {
		if (typeof window === "undefined") {
			setIsDesktopFilterLayout(false);
			return;
		}

		const query = "(min-width: 768px)";
		const mediaQuery = window.matchMedia(query);
		const updateMatch = (event: MediaQueryListEvent | MediaQueryList) => {
			setIsDesktopFilterLayout(event.matches);
		};

		updateMatch(mediaQuery);
		mediaQuery.addEventListener("change", updateMatch);

		return () => {
			mediaQuery.removeEventListener("change", updateMatch);
		};
	}, []);

	useEffect(() => {
		setHeaderOpen(isDesktopFilterLayout);
	}, [isDesktopFilterLayout]);

	useEffect(() => {
		if (getCatalogFilters.status !== "SUCCESS") {
			return;
		}

		const updated = getCatalogFilters.data.reduce(
			(prev, current) => {
				if (!prev[current.METAKEY]) {
					prev[current.METAKEY] = [];
				}
				prev[current.METAKEY].push({
					value: current.METAVALUE,
					count: current.count,
				});
				return prev;
			},
			{} as Record<string, { value: string; count: number }[]>,
		);

		const fieldKeysWithOptions = list.filter((k) => {
			return (
				k.display_options === "single-checklist" ||
				k.display_options === "multi-checklist" ||
				k.display_options === "single-select" ||
				k.display_options === "multi-select" ||
				k.display_options === "single-typeahead" ||
				k.display_options === "multi-typeahead" ||
				k.display_options === "select-box"
			);
		});

		fieldKeysWithOptions.forEach((filter) => {
			if (filter.display_values) {
				const split = filter.display_values.split(",");
				const formatted = split.map((val) => ({
					value: val,
					count: 0,
				}));
				updated[filter.metakey] = formatted;
			}
			setShowCollapsible((set) => ({
				...set,
				[filter.metakey]: true,
			}));
		});

		const validMap: Record<string, string[]> = Object.entries(
			updated,
		).reduce(
			(acc, [k, v]) => {
				acc[k] = (v as { value: string }[]).map((o) => o.value);
				return acc;
			},
			{} as Record<string, string[]>,
		);

		setFilterVisibility((prevVisibility) => {
			const newVisibility = { ...prevVisibility };
			Object.entries(prevVisibility).forEach(([fieldKey, fieldValue]) => {
				const validValues = validMap[fieldKey] || [];
				const filteredValues = fieldValue.value.filter((val) =>
					validValues.includes(val),
				);

				if (filteredValues.length !== fieldValue.value.length) {
					newVisibility[fieldKey] = {
						...fieldValue,
						value: filteredValues,
					};
				}
			});
			return newVisibility;
		});

		setFilterOptions(updated);
	}, [getCatalogFilters.status, getCatalogFilters.data, list]);

	/**
	 * Toggle a specific filter value on/off
	 */
	const toggleFilter = useCallback(
		(filterLabel: string, filterValue: string) => {
			setFilterVisibility((prev) => {
				const current = prev[filterLabel];
				if (!current) return prev;

				const index = current.value.indexOf(filterValue);
				const nextValue =
					index === -1
						? [...current.value, filterValue]
						: current.value.filter((v) => v !== filterValue);

				const nextVisibility = {
					...prev,
					[filterLabel]: { ...current, value: nextValue },
				};

				// Build constructed filters and call onChange
				const constructedFilters: Record<string, string[]> = {};
				Object.entries(nextVisibility).forEach(([key, fv]) => {
					if (fv.value.length) {
						constructedFilters[key] = [...fv.value];
					}
				});

				onChange(constructedFilters);

				return nextVisibility;
			});
		},
		[onChange],
	);

	/**
	 * Clear all active filters
	 */
	const clearAllFilters = useCallback(() => {
		setFilterVisibility((prev) => {
			const nextVisibility = { ...prev };
			Object.keys(nextVisibility).forEach((key) => {
				nextVisibility[key] = { ...nextVisibility[key], value: [] };
			});
			return nextVisibility;
		});

		onChange({});
		onAccessChange?.([]);
	}, [onChange, onAccessChange]);

	const toggleAccess = (value: CatalogAccessFilter) => {
		if (!access || !onAccessChange) {
			return;
		}
		onAccessChange(
			access.includes(value)
				? access.filter((v) => v !== value)
				: [...access, value],
		);
	};

	/**
	 * One filter chip, per the board: a `secondary` xs pill, `default` when chosen, with the
	 * count of resources that have it after the label.
	 */
	const renderOption = (
		id: string,
		label: string,
		checked: boolean,
		onToggle: () => void,
		testId: string,
		count?: number,
	) => (
		<Button
			key={id}
			type="button"
			size="xs"
			variant={checked ? "default" : "secondary"}
			aria-pressed={checked}
			onClick={onToggle}
			data-testid={testId}
		>
			{label}
			{count != null && (
				<span
					className={cn(
						"tabular-nums",
						checked ? "opacity-70" : "text-muted-foreground",
					)}
				>
					{count}
				</span>
			)}
		</Button>
	);

	const filterBody = (
		<div className="flex flex-col">
			{/* Access: what the user created, and the access they hold */}
			{access ? (
				<div className="border-border flex flex-col gap-2 border-t py-3">
					<span className="text-xs font-medium">Access</span>
					<div className="flex flex-wrap gap-1.5">
						{CATALOG_ACCESS_FILTERS.map(({ value, label }) =>
							renderOption(
								`filterbox-access-${value}`,
								label,
								access.includes(value),
								() => toggleAccess(value),
								formatToDataTestId(
									`filterbox-access-${value}-filterBtn`,
								),
							),
						)}
					</div>
				</div>
			) : null}

			{/* Search input */}
			{Object.entries(filterOptions).length ? (
				<div className="pt-1 pb-2.5">
					<InputGroup className="gap-2 px-3">
						<InputGroupAddon>
							<SearchIcon className="size-4" />
						</InputGroupAddon>
						<InputGroupInput
							placeholder="Search filters…"
							aria-label="Search filters"
							value={filterSearch}
							onChange={(e) => setFilterSearch(e.target.value)}
							data-testid="filterbox-search"
						/>
					</InputGroup>
				</div>
			) : null}

			{/* Filter sections */}
			{Object.entries(filterOptions).map(([key, options]) => {
				const activeCount = filterVisibility[key]?.value.length || 0;
				const isExpanded = expandedSections[key] || false;

				// Sort: selected items first, then by search match
				const filteredOptions = options.filter((opt) =>
					opt.value
						.toLowerCase()
						.includes(filterSearch.toLowerCase()),
				);

				const selectedOptions = filteredOptions.filter((opt) =>
					filterVisibility[key]?.value.includes(opt.value),
				);
				const unselectedOptions = filteredOptions.filter(
					(opt) => !filterVisibility[key]?.value.includes(opt.value),
				);

				// Always show selected first, then unselected up to limit
				const visibleUnselected = isExpanded
					? unselectedOptions
					: unselectedOptions.slice(
							0,
							Math.max(
								0,
								COLLAPSED_ITEM_LIMIT - selectedOptions.length,
							),
						);

				const hasMore =
					unselectedOptions.length > visibleUnselected.length;

				return (
					<Collapsible
						key={key}
						open={showCollapsible[key]}
						onOpenChange={(open) =>
							setShowCollapsible((prev) => ({
								...prev,
								[key]: open,
							}))
						}
						className="border-border flex flex-col gap-2 border-t py-3"
					>
						<CollapsibleTrigger className="focus-visible:ring-ring/25 flex w-full cursor-pointer items-center justify-between gap-2 rounded-sm text-start text-xs font-medium outline-none focus-visible:ring-3">
							<span className="flex items-center gap-1.5">
								{toTitleCase(formatUnderscoreLabel(key))}
								{activeCount > 0 && (
									<Badge
										variant="secondary"
										className="tabular-nums"
									>
										{activeCount}
									</Badge>
								)}
							</span>
							{showCollapsible[key] ? (
								<ChevronUp className="text-muted-foreground size-4" />
							) : (
								<ChevronDown className="text-muted-foreground size-4" />
							)}
						</CollapsibleTrigger>

						<CollapsibleContent className="flex flex-col items-start gap-1.5">
							<div className="flex flex-wrap gap-1.5">
								{[...selectedOptions, ...visibleUnselected].map(
									(opt) =>
										renderOption(
											`filterbox-${key}-${opt.value}`,
											opt.value,
											filterVisibility[
												key
											]?.value.includes(opt.value) ??
												false,
											() => toggleFilter(key, opt.value),
											formatToDataTestId(
												`filterbox-${opt.value}-filterBtn`,
											),
											opt.count,
										),
								)}
							</div>

							{/* Show more / Show less */}
							{(hasMore || isExpanded) && (
								<Button
									type="button"
									variant="link"
									size="xs"
									onClick={() => {
										setExpandedSections((prev) => ({
											...prev,
											[key]: !prev[key],
										}));
									}}
								>
									{isExpanded
										? "Show less"
										: `+${unselectedOptions.length - visibleUnselected.length} more`}
								</Button>
							)}
						</CollapsibleContent>
					</Collapsible>
				);
			})}
		</div>
	);

	return (
		<aside
			aria-label="Filters"
			className={cn(
				surfaceVariants({ material: "card" }),
				"flex w-full flex-col overflow-x-hidden overflow-y-auto rounded-3xl px-4 py-3.5 md:max-h-[calc(100vh-220px)]",
			)}
		>
			<Collapsible
				open={isDesktopFilterLayout ? true : headerOpen}
				onOpenChange={isDesktopFilterLayout ? undefined : setHeaderOpen}
			>
				{/* the gap under the header only while the filters show, so a collapsed box stays tight */}
				<div
					className={cn(
						"flex items-center justify-between gap-2",
						(isDesktopFilterLayout || headerOpen) && "pb-2.5",
					)}
				>
					<div className="flex items-center gap-2 text-sm font-medium">
						<SlidersHorizontal className="text-muted-foreground size-4" />
						Filters
						{totalActiveFilters > 0 && (
							<Badge className="tabular-nums">
								{totalActiveFilters}
							</Badge>
						)}
						{totalActiveFilters > 0 && (
							<Button
								type="button"
								variant="ghost"
								size="xs"
								onClick={clearAllFilters}
								data-testid="filterbox-clear-all"
							>
								Clear all
							</Button>
						)}
					</div>
					{!isDesktopFilterLayout ? (
						<CollapsibleTrigger
							render={
								<Button
									variant="ghost"
									size="icon-sm"
									aria-label={
										headerOpen
											? "Collapse filters"
											: "Expand filters"
									}
								/>
							}
						>
							{headerOpen ? <ChevronUp /> : <ChevronDown />}
						</CollapsibleTrigger>
					) : null}
				</div>
				<CollapsibleContent>{filterBody}</CollapsibleContent>
			</Collapsible>
		</aside>
	);
};
