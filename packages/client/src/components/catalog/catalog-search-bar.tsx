import {
	ArrowDown,
	ArrowUp,
	LayoutGrid,
	List,
	SearchIcon,
	X,
} from "lucide-react";
import { Button } from "@semoss/ui/button";
import {
	InputGroup,
	InputGroupAddon,
	InputGroupButton,
	InputGroupInput,
} from "@semoss/ui/input-group";
import {
	Select,
	SelectContent,
	SelectItem,
	SelectTrigger,
	SelectValue,
} from "@semoss/ui/select";
import { Tooltip, TooltipContent, TooltipTrigger } from "@semoss/ui/tooltip";

interface SortOption {
	value: string;
	label: string;
}

interface CatalogSearchBarProps {
	/** Current search value */
	search: string;

	/** Callback when search value changes */
	onSearchChange: (value: string) => void;

	/** Placeholder text for search input */
	placeholder?: string;

	/** Current sort value */
	sortValue: string;

	/** Current sort order */
	sortOrder: "ASC" | "DESC";

	/** Available sort options */
	sortOptions?: SortOption[];

	/** Callback when sort key changzes */
	onSortChange: (sortValue: string, sortOrder: "ASC" | "DESC") => void;

	/** Show the ability to switch grid styles */
	showGridStyle: boolean;

	/** Card style for the catalog items */
	gridStyle: "LIST" | "CARD";

	/** Callback when card style changes */
	onGridStyleChange: (gridStyle: "LIST" | "CARD") => void;
}

/**
 * The catalog toolbar: the search pill (a glass `InputGroup`, `rounded-full px-3 gap-2`) with the
 * board's 180px (`w-45`) sort select and the sort and view controls beside it.
 */
export const CatalogSearchBar = ({
	search,
	onSearchChange,
	placeholder = "Search",
	sortValue,
	sortOrder,
	sortOptions = [],
	onSortChange,
	showGridStyle = true,
	gridStyle = "LIST",
	onGridStyleChange = () => null,
}: CatalogSearchBarProps) => {
	return (
		<div className="flex w-full min-w-0 flex-wrap items-end gap-2 md:flex-nowrap">
			<InputGroup className="flex-1 gap-2 px-3">
				<InputGroupAddon>
					<SearchIcon className="text-muted-foreground size-4" />
				</InputGroupAddon>
				<InputGroupInput
					placeholder={placeholder}
					value={search}
					onChange={(e) => onSearchChange(e.target.value)}
					data-testid="search-bar"
				/>
				{search && (
					<InputGroupAddon align="inline-end">
						<InputGroupButton
							size="icon-xs"
							variant="ghost"
							onClick={() => onSearchChange("")}
							aria-label="Clear search"
						>
							<X className="size-4" />
						</InputGroupButton>
					</InputGroupAddon>
				)}
			</InputGroup>
			<div className="flex w-full items-center gap-2 md:w-auto md:shrink-0">
				<div className="min-w-0 flex-1 md:w-45 md:flex-none">
					<Select
						items={sortOptions}
						value={sortValue}
						onValueChange={(value) =>
							onSortChange(value, sortOrder)
						}
					>
						<SelectTrigger className="w-full" aria-label="Sort By">
							<SelectValue placeholder="Name" />
						</SelectTrigger>
						<SelectContent>
							{sortOptions.map((option) => (
								<SelectItem
									key={option.value}
									value={option.value}
								>
									{option.label}
								</SelectItem>
							))}
						</SelectContent>
					</Select>
				</div>
				<div className="flex shrink-0 items-center gap-2">
					<Tooltip>
						<TooltipTrigger
							render={
								<Button
									variant={
										sortOrder === "ASC"
											? "default"
											: "outline"
									}
									size="icon"
									aria-label="Ascending Order"
									onClick={() =>
										onSortChange(sortValue, "ASC")
									}
								/>
							}
						>
							<ArrowUp className="size-4" />
						</TooltipTrigger>
						<TooltipContent
							sideOffset={4}
							className="max-w-xs break-words"
						>
							{"Ascending Order"}
						</TooltipContent>
					</Tooltip>
					<Tooltip>
						<TooltipTrigger
							render={
								<Button
									variant={
										sortOrder === "DESC"
											? "default"
											: "outline"
									}
									size="icon"
									aria-label="Descending Order"
									onClick={() =>
										onSortChange(sortValue, "DESC")
									}
								/>
							}
						>
							<ArrowDown className="size-4" />
						</TooltipTrigger>
						<TooltipContent
							sideOffset={4}
							className="max-w-xs break-words"
						>
							{"Descending Order"}
						</TooltipContent>
					</Tooltip>
				</div>
				{showGridStyle && (
					<div className="flex shrink-0 items-center gap-2">
						<Tooltip>
							<TooltipTrigger
								render={
									<Button
										variant={
											gridStyle === "LIST"
												? "secondary"
												: "outline"
										}
										size="icon"
										aria-label="List view"
										onClick={() =>
											onGridStyleChange("LIST")
										}
									/>
								}
							>
								<List className="size-4" />
							</TooltipTrigger>
							<TooltipContent
								sideOffset={4}
								className="max-w-xs break-words"
							>
								{"List view"}
							</TooltipContent>
						</Tooltip>
						<Tooltip>
							<TooltipTrigger
								render={
									<Button
										variant={
											gridStyle === "CARD"
												? "secondary"
												: "outline"
										}
										size="icon"
										aria-label="Grid view"
										onClick={() =>
											onGridStyleChange("CARD")
										}
									/>
								}
							>
								<LayoutGrid className="size-4" />
							</TooltipTrigger>
							<TooltipContent
								sideOffset={4}
								className="max-w-xs break-words"
							>
								{"Grid view"}
							</TooltipContent>
						</Tooltip>
					</div>
				)}
			</div>
		</div>
	);
};
