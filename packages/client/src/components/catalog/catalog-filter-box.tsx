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
import { Input } from "@semoss/ui/input";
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
import { getTagColorPalette } from "@/utility/tags";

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
 * A catalog's filters: the access filters, when given, then a section for each
 * metadata key the server marks filterable, with its values and how many
 * resources have each. Open beside the catalog on wide screens and folded
 * away on narrow ones.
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

	const getValuePillStyle = (value: string, isSelected: boolean) => {
		const palette = getTagColorPalette(value);

		if (isSelected) {
			return {
				backgroundColor: palette.backgroundColor,
				color: palette.color,
				borderColor: palette.borderColor,
			};
		}

		return undefined;
	};

	const filterBody = (
		<div className="flex flex-col gap-1 pb-3">
			{/* Access: what the user created, and the access they hold */}
			{access ? (
				<div className="px-3 pt-1">
					<div className="flex h-8 items-center gap-2 px-2">
						<span className="text-foreground text-sm font-medium">
							Access
						</span>
						{access.length > 0 && (
							<Badge
								variant="secondary"
								className="h-5 min-w-5 rounded-full px-1.5 text-xs leading-none font-medium [font-variant-numeric:tabular-nums]"
							>
								{access.length}
							</Badge>
						)}
					</div>
					<div className="flex flex-wrap gap-1.5 px-1 pt-2 pb-1">
						{CATALOG_ACCESS_FILTERS.map(({ value, label }) => {
							const isSelected = access.includes(value);
							return (
								<button
									type="button"
									key={value}
									onClick={() => toggleAccess(value)}
									aria-pressed={isSelected}
									className={
										isSelected
											? "border-primary/30 bg-primary/10 text-primary hover:bg-primary/20 inline-flex items-center gap-1.5 rounded-full border px-2.5 py-1 text-xs font-medium transition-all duration-200 active:scale-95"
											: "border-border text-foreground hover:border-foreground/30 hover:bg-accent inline-flex items-center gap-1.5 rounded-full border bg-transparent px-2.5 py-1 text-xs transition-all duration-200 active:scale-95"
									}
									data-testid={formatToDataTestId(
										`filterbox-access-${value}-filterBtn`,
									)}
								>
									<span>{label}</span>
								</button>
							);
						})}
					</div>
					{Object.entries(filterOptions).length > 0 && (
						<div className="bg-border/50 mx-1 mt-2 h-px" />
					)}
				</div>
			) : null}

			{/* Search input */}
			{Object.entries(filterOptions).length ? (
				<div className="mx-3 mt-1">
					<div className="relative">
						<SearchIcon className="text-muted-foreground absolute top-1/2 left-3 size-3.5 -translate-y-1/2" />
						<Input
							placeholder="Search filters..."
							value={filterSearch}
							onChange={(e) => setFilterSearch(e.target.value)}
							className="bg-muted/50 placeholder:text-muted-foreground/70 focus-visible:ring-ring h-8 w-full rounded-lg border-none pr-3 pl-9 text-xs focus-visible:ring-1"
							data-testid="filterbox-search"
						/>
					</div>
				</div>
			) : null}

			{/* Filter sections */}
			{Object.entries(filterOptions).map(([key, options], i) => {
				const totalSections = Object.entries(filterOptions).length;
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
					<div key={key} className="px-3 pt-1">
						<Collapsible
							open={showCollapsible[key]}
							onOpenChange={(open) =>
								setShowCollapsible((prev) => ({
									...prev,
									[key]: open,
								}))
							}
						>
							<CollapsibleTrigger
								render={
									<Button
										type="button"
										variant="ghost"
										className="hover:bg-accent/50 flex h-8 w-full items-center justify-between rounded-md px-2 py-1 has-[>svg]:px-2"
									/>
								}
							>
								<span className="flex items-center gap-2">
									<span className="text-foreground text-sm font-medium">
										{toTitleCase(
											formatUnderscoreLabel(key),
										)}
									</span>
									{activeCount > 0 && (
										<Badge
											variant="secondary"
											className="h-5 min-w-5 rounded-full px-1.5 text-xs leading-none font-medium [font-variant-numeric:tabular-nums]"
										>
											{activeCount}
										</Badge>
									)}
								</span>
								{showCollapsible[key] ? (
									<ChevronUp className="text-muted-foreground size-3.5" />
								) : (
									<ChevronDown className="text-muted-foreground size-3.5" />
								)}
							</CollapsibleTrigger>

							<CollapsibleContent>
								<div className="flex flex-wrap gap-1.5 px-1 pt-2 pb-1">
									{/* Selected pills always shown */}
									{selectedOptions.map((opt) => (
										<button
											type="button"
											key={opt.value}
											onClick={() =>
												toggleFilter(key, opt.value)
											}
											aria-pressed={true}
											aria-label={`Remove ${opt.value} filter`}
											className="border-primary/30 bg-primary/10 text-primary hover:bg-primary/20 inline-flex items-center gap-1.5 rounded-full border px-2.5 py-1 text-xs font-medium transition-all duration-200 active:scale-95"
											style={getValuePillStyle(
												opt.value,
												true,
											)}
											data-testid={formatToDataTestId(
												`filterbox-${opt.value}-filterBtn`,
											)}
										>
											<span>{opt.value}</span>
											{opt.count != null && (
												<span className="text-primary/60 text-xs">
													{opt.count}
												</span>
											)}
										</button>
									))}

									{/* Unselected pills */}
									{visibleUnselected.map((opt) => (
										<button
											type="button"
											key={opt.value}
											onClick={() =>
												toggleFilter(key, opt.value)
											}
											aria-pressed={false}
											aria-label={`Filter by ${opt.value}`}
											className="border-border text-foreground hover:border-foreground/30 hover:bg-accent inline-flex items-center gap-1.5 rounded-full border bg-transparent px-2.5 py-1 text-xs transition-all duration-200 active:scale-95"
											style={getValuePillStyle(
												opt.value,
												false,
											)}
											data-testid={formatToDataTestId(
												`filterbox-${opt.value}-filterBtn`,
											)}
										>
											<span>{opt.value}</span>
											{opt.count != null && (
												<span className="text-xs opacity-70">
													{opt.count}
												</span>
											)}
										</button>
									))}
								</div>

								{/* Show more / Show less */}
								{(hasMore || isExpanded) && (
									<Button
										type="button"
										variant="ghost"
										className="text-primary hover:text-primary/80 mt-0.5 h-auto px-2 py-1 text-xs font-normal hover:bg-transparent"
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

						{i + 1 !== totalSections && (
							<div className="bg-border/50 mx-1 mt-2 h-px" />
						)}
					</div>
				);
			})}
		</div>
	);

	return (
		<div className="bg-card flex w-full flex-col overflow-x-hidden overflow-y-auto rounded-xl border shadow-sm md:max-h-[calc(100vh-220px)] md:w-[352px]">
			<div className="w-full">
				<Collapsible
					open={isDesktopFilterLayout ? true : headerOpen}
					onOpenChange={
						isDesktopFilterLayout ? undefined : setHeaderOpen
					}
				>
					<div
						className={`flex items-center px-4 pb-2 ${
							isDesktopFilterLayout
								? "justify-start pt-4"
								: "justify-between pt-2"
						}`}
					>
						<div className="flex items-center gap-2">
							<SlidersHorizontal className="text-muted-foreground size-4" />
							<h6 className="text-foreground text-sm font-semibold">
								Filters
							</h6>
							{totalActiveFilters > 0 && (
								<Badge
									variant="default"
									className="h-5 min-w-5 rounded-full px-1.5 text-xs leading-none [font-variant-numeric:tabular-nums]"
								>
									{totalActiveFilters}
								</Badge>
							)}
							{totalActiveFilters > 0 && (
								<Button
									type="button"
									variant="ghost"
									className="text-primary hover:text-primary/80 h-auto px-2 py-1 text-xs font-medium"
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
										className="size-7 rounded-md"
										aria-label={
											headerOpen
												? "Collapse filters"
												: "Expand filters"
										}
									/>
								}
							>
								{headerOpen ? (
									<ChevronUp className="size-3.5" />
								) : (
									<ChevronDown className="size-3.5" />
								)}
							</CollapsibleTrigger>
						) : null}
					</div>
					<CollapsibleContent>{filterBody}</CollapsibleContent>
				</Collapsible>
			</div>
		</div>
	);
};
