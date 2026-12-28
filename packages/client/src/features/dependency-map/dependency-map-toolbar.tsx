import { Filter, RefreshCcwDot, RefreshCw } from "lucide-react";
import { useId } from "react";
import { Button } from "@semoss/ui/button";
import { Checkbox } from "@semoss/ui/checkbox";
import { InputGroupButton } from "@semoss/ui/input-group";
import { Label } from "@semoss/ui/label";
import { Popover, PopoverContent, PopoverTrigger } from "@semoss/ui/popover";
import {
	Select,
	SelectContent,
	SelectGroup,
	SelectItem,
	SelectLabel,
	SelectSeparator,
	SelectTrigger,
	SelectValue,
} from "@semoss/ui/select";
import { Separator } from "@semoss/ui/separator";
import { Spinner } from "@semoss/ui/spinner";
import { Switch } from "@semoss/ui/switch";
import { cn } from "@semoss/ui/utils";
import { DEPENDENCY_ROLE_LABELS } from "@/features/catalog/dependencies/catalog-dependency";
import {
	DEPENDENCY_FAMILIES,
	type DependencyFamily,
	FAMILY_ORDER,
	type LinkFilter,
} from "./dependency-graph";
import { FAMILY_SWATCH_CLASS } from "./dependency-legend-lists";
import { DependencyMapSearch } from "./dependency-map-search";
import { ExpandCanvasButton } from "./expand-canvas-button";
import { MapControlPill } from "./map-control-pill";
import { MapTooltip } from "./map-tooltip";
import type {
	DependencyMapViewChange,
	DependencyMapViewState,
} from "./use-dependency-map-view";

/** The automatic link roles the links filter offers one at a time, by name. */
const ROLE_CHOICES = Object.entries(DEPENDENCY_ROLE_LABELS)
	.filter(([role]) => role !== "MANUAL")
	.sort(([, a], [, b]) => a.localeCompare(b));

/** What the links filter's trigger reads out for each choice. */
const LINK_ITEMS = [
	{ value: "ALL", label: "All links" },
	{ value: "AUTOMATIC", label: "Automatic links" },
	{ value: "MANUAL", label: "Manual links" },
	...ROLE_CHOICES.map(([role, label]) => ({ value: role, label })),
];

/** Props for {@link DependencyMapToolbar}. */
export interface DependencyMapToolbarProps {
	/**
	 * How many items of each family the filters choose from: the whole
	 * network, or an exploration's items, before the filters
	 */
	familyCounts: ReadonlyMap<DependencyFamily, number>;
	/** The view */
	view: DependencyMapViewState;
	/** Changes the view */
	onViewChange: (change: DependencyMapViewChange) => void;
	/** Clears the search and filters */
	onClearFilters: () => void;
	/** The search's matches, best first */
	matches: readonly string[];
	/** Centers the canvas on an item and selects it */
	onJump: (id: string) => void;
	/** Whether the network is being read again */
	isRefreshing: boolean;
	/** Reads the network again */
	onRefresh: () => void;
	/** Opens Sync Automatic Dependencies */
	onSync: () => void;
	/** Whether the map fills the window */
	isExpanded: boolean;
	/** Expands or collapses the map */
	onToggleExpand: () => void;
}

/**
 * The map's one toolbar, led by search as the board draws it: the search box
 * ends in the Filters button, which carries a small `primary` dot while a
 * filter is on, and the map's actions sit in a `control` pill at the far end with
 * Sync as the one primary action. The filters' popover holds the switch that
 * draws only what the search and filters keep (laid out on its own, or in an
 * exploration where the exploration placed it); in User Access that switch is
 * on the view's own bar, where it also keeps only what the person can use.
 * The view toggle is on the canvas.
 */
export const DependencyMapToolbar = ({
	familyCounts: counts,
	view,
	onViewChange,
	onClearFilters,
	matches,
	onJump,
	isRefreshing,
	onRefresh,
	onSync,
	isExpanded,
	onToggleExpand,
}: DependencyMapToolbarProps) => {
	const typesId = useId();
	const linksId = useId();
	const shownFamilies = FAMILY_ORDER.filter((family) => counts.has(family));
	const isFamilyShown = (family: DependencyFamily): boolean =>
		view.families === null || view.families.has(family);
	const filterCount =
		(view.families === null ? 0 : 1) + (view.links === "ALL" ? 0 : 1);

	const handleFamilyChange = (family: DependencyFamily, isShown: boolean) => {
		const next = new Set(shownFamilies.filter(isFamilyShown));
		if (isShown) {
			next.add(family);
		} else {
			next.delete(family);
		}
		// every family shown is the same as no filter
		onViewChange({
			families: next.size === shownFamilies.length ? null : next,
		});
	};

	return (
		<div className="flex flex-wrap items-center gap-2">
			<DependencyMapSearch
				query={view.query}
				onQueryChange={(query) => onViewChange({ query })}
				matches={matches}
				onJump={onJump}
			>
				<Popover>
					<MapTooltip label="Filters">
						<PopoverTrigger
							render={
								<InputGroupButton
									size="icon-sm"
									className="relative"
									aria-pressed={filterCount > 0}
									aria-label={
										filterCount > 0
											? `Filters, ${filterCount} on`
											: "Filters"
									}
								/>
							}
						>
							<Filter aria-hidden="true" />
							{filterCount > 0 ? (
								<span
									aria-hidden="true"
									className="bg-primary ring-popover absolute top-1 right-1 size-2 rounded-full ring-2"
								/>
							) : null}
						</PopoverTrigger>
					</MapTooltip>
					<PopoverContent
						align="start"
						className="flex w-72 flex-col gap-3"
					>
						{view.lens === "access" ? null : (
							<>
								<Label className="justify-between">
									Show only matches
									<Switch
										size="sm"
										checked={view.showSubsetOnly}
										onCheckedChange={(showSubsetOnly) =>
											onViewChange({ showSubsetOnly })
										}
									/>
								</Label>
								<Separator />
							</>
						)}
						<fieldset className="flex flex-col gap-1">
							<div className="flex items-center justify-between">
								<legend className="text-sm font-medium">
									Types
								</legend>
								<div className="flex items-center gap-1">
									<Button
										type="button"
										size="xs"
										variant="ghost"
										disabled={view.families === null}
										onClick={() =>
											onViewChange({ families: null })
										}
									>
										Show All
									</Button>
									<Button
										type="button"
										size="xs"
										variant="ghost"
										disabled={view.families?.size === 0}
										onClick={() =>
											onViewChange({
												families: new Set(),
											})
										}
									>
										Hide All
									</Button>
								</div>
							</div>
							{shownFamilies.map((family) => {
								const config = DEPENDENCY_FAMILIES[family];
								const checkboxId = `${typesId}-${family}`;
								return (
									<div
										key={family}
										className="flex h-7 items-center gap-2"
									>
										<Checkbox
											id={checkboxId}
											checked={isFamilyShown(family)}
											onCheckedChange={(checked) =>
												handleFamilyChange(
													family,
													checked === true,
												)
											}
										/>
										<span
											aria-hidden="true"
											className={cn(
												FAMILY_SWATCH_CLASS,
												config.swatchClass,
											)}
										/>
										<Label
											htmlFor={checkboxId}
											className="flex-1 font-normal"
										>
											{config.label}
										</Label>
										<span className="text-muted-foreground text-xs tabular-nums">
											{(
												counts.get(family) ?? 0
											).toLocaleString()}
										</span>
									</div>
								);
							})}
						</fieldset>
						<div className="flex flex-col gap-1.5">
							<Label htmlFor={linksId}>Links</Label>
							<Select
								value={view.links}
								items={LINK_ITEMS}
								onValueChange={(links) =>
									links &&
									onViewChange({ links: links as LinkFilter })
								}
							>
								<SelectTrigger id={linksId} className="w-full">
									<SelectValue />
								</SelectTrigger>
								<SelectContent>
									<SelectItem value="ALL">
										All links
									</SelectItem>
									<SelectItem value="AUTOMATIC">
										Automatic links
									</SelectItem>
									<SelectItem value="MANUAL">
										Manual links
									</SelectItem>
									<SelectSeparator />
									<SelectGroup>
										<SelectLabel>One role</SelectLabel>
										{ROLE_CHOICES.map(([role, label]) => (
											<SelectItem key={role} value={role}>
												{label}
											</SelectItem>
										))}
									</SelectGroup>
								</SelectContent>
							</Select>
						</div>
						<Button
							type="button"
							size="sm"
							variant="outline"
							className="self-start"
							disabled={view.query === "" && filterCount === 0}
							onClick={onClearFilters}
						>
							Clear Search and Filters
						</Button>
					</PopoverContent>
				</Popover>
			</DependencyMapSearch>
			<MapControlPill
				role="group"
				aria-label="Map actions"
				className="ml-auto"
			>
				<MapTooltip label={isRefreshing ? "Refreshing..." : "Refresh"}>
					<Button
						type="button"
						size="icon"
						variant="ghost"
						aria-label="Refresh"
						disabled={isRefreshing}
						onClick={onRefresh}
					>
						{isRefreshing ? (
							<Spinner />
						) : (
							<RefreshCw aria-hidden="true" />
						)}
					</Button>
				</MapTooltip>
				<ExpandCanvasButton
					isExpanded={isExpanded}
					onToggle={onToggleExpand}
					isInPill={true}
				/>
				<MapTooltip label="Work out the automatic dependencies again">
					<Button type="button" onClick={onSync}>
						<RefreshCcwDot aria-hidden="true" />
						Sync
					</Button>
				</MapTooltip>
			</MapControlPill>
		</div>
	);
};
