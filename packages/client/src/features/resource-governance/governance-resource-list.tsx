import { ArrowDownUp, Search, Trash2 } from "lucide-react";
import { type ReactNode, useId, useState } from "react";
import { Button } from "@semoss/ui/button";
import { Checkbox } from "@semoss/ui/checkbox";
import {
	DropdownMenu,
	DropdownMenuContent,
	DropdownMenuRadioGroup,
	DropdownMenuRadioItem,
	DropdownMenuTrigger,
} from "@semoss/ui/dropdown-menu";
import { useInfiniteScroll } from "@semoss/ui/hooks/use-infinite-scroll";
import {
	InputGroup,
	InputGroupAddon,
	InputGroupInput,
} from "@semoss/ui/input-group";
import { Label } from "@semoss/ui/label";
import { Spinner } from "@semoss/ui/spinner";
import { surfaceVariants } from "@semoss/ui/surface";
import { Tooltip, TooltipContent, TooltipTrigger } from "@semoss/ui/tooltip";
import { cn } from "@semoss/ui/utils";
import { DeleteGovernanceResourcesDialog } from "./delete-governance-resources-dialog";
import { GovernanceResourceIcon } from "./governance-resource-icon";
import { GOVERNANCE_NOUNS, type GovernanceType } from "./governance-types";
import type {
	GovernanceResource,
	GovernanceResources,
	GovernanceSort,
} from "./use-governance-resources";

const SORT_OPTIONS: readonly { value: GovernanceSort; label: string }[] = [
	{ value: "NAME", label: "Name" },
	{ value: "NEWEST", label: "Newest First" },
	{ value: "OLDEST", label: "Oldest First" },
];

interface GovernanceResourceListProps {
	/** The type whose projects or engines are listed */
	entry: GovernanceType;
	/** The type dropdown, shown at the top of the list */
	typeSelect: ReactNode;
	/** The resources read so far, and how to read more */
	list: GovernanceResources;
	/** The search as typed */
	search: string;
	/** The search the list was read with, once typing paused */
	appliedSearch: string;
	/** Changes the search */
	onSearchChange: (search: string) => void;
	/** How the list is ordered */
	sort: GovernanceSort;
	/** Changes the order */
	onSortChange: (sort: GovernanceSort) => void;
	/** The resource open beside the list */
	selectedId?: string;
	/** Opens a resource */
	onSelect: (resource: GovernanceResource) => void;
	/** Called with the ids of the resources deleted from the list */
	onDeleted: (ids: string[]) => void;
}

/**
 * The projects or engines of one type, searchable by name, read a page at a
 * time as the list scrolls. Choosing one opens it beside the list; checking
 * several deletes them together, after a confirmation. Per the board it is a `rounded-3xl` card
 * panel whose rows carry a 32px icon, the name (500) and the mono id, the open one on `accent`.
 */
export const GovernanceResourceList = ({
	entry,
	typeSelect,
	list,
	search,
	appliedSearch,
	onSearchChange,
	sort,
	onSortChange,
	selectedId,
	onSelect,
	onDeleted,
}: GovernanceResourceListProps) => {
	const selectAllId = useId();
	const { resources, isLoading, hasMore, loadMore } = list;
	const nouns = GOVERNANCE_NOUNS[entry.kind];
	const [checkedIds, setCheckedIds] = useState<Set<string>>(new Set());
	const [isDeleteOpen, setIsDeleteOpen] = useState(false);
	const [deleteTargets, setDeleteTargets] = useState<GovernanceResource[]>(
		[],
	);
	const { setScroll } = useInfiniteScroll({
		disabled: isLoading || !hasMore,
		onNext: loadMore,
	});

	// a resource that left the list, such as after a search, is no longer picked
	const checked = resources.filter((resource) => checkedIds.has(resource.id));
	const isAllChecked =
		resources.length > 0 && checked.length === resources.length;

	const toggleChecked = (id: string) => {
		setCheckedIds((current) => {
			const next = new Set(current);
			if (next.has(id)) {
				next.delete(id);
			} else {
				next.add(id);
			}
			return next;
		});
	};

	const toggleAll = () => {
		setCheckedIds((current) => {
			const next = new Set(current);
			for (const resource of resources) {
				if (isAllChecked) {
					next.delete(resource.id);
				} else {
					next.add(resource.id);
				}
			}
			return next;
		});
	};

	const openDelete = () => {
		setDeleteTargets(checked);
		setIsDeleteOpen(true);
	};

	const handleDeleted = (ids: string[]) => {
		setIsDeleteOpen(false);
		// the ones that could not be deleted stay picked, to try again
		setCheckedIds((current) => {
			const next = new Set(current);
			for (const id of ids) {
				next.delete(id);
			}
			return next;
		});
		if (ids.length > 0) {
			onDeleted(ids);
		}
	};

	return (
		<aside
			className={cn(
				surfaceVariants({ material: "card" }),
				"flex h-full min-h-0 flex-col overflow-hidden rounded-3xl",
			)}
		>
			<div className="border-border flex flex-col gap-2 border-b p-3">
				{typeSelect}
				<div className="flex items-center gap-2">
					<InputGroup className="flex-1">
						<InputGroupAddon>
							<Search className="size-4" aria-hidden />
						</InputGroupAddon>
						<InputGroupInput
							placeholder={`Search ${entry.label.toLowerCase()} ${nouns.plural}`}
							aria-label={`Search ${entry.label.toLowerCase()} ${nouns.plural}`}
							value={search}
							onChange={(event) =>
								onSearchChange(event.target.value)
							}
						/>
					</InputGroup>
					<DropdownMenu>
						<Tooltip>
							<TooltipTrigger
								render={
									<DropdownMenuTrigger
										render={
											<Button
												variant="outline"
												size="icon"
												aria-label="Sort"
											/>
										}
									/>
								}
							>
								<ArrowDownUp aria-hidden />
							</TooltipTrigger>
							<TooltipContent>Sort</TooltipContent>
						</Tooltip>
						<DropdownMenuContent align="end">
							<DropdownMenuRadioGroup
								value={sort}
								onValueChange={(value) =>
									onSortChange(value as GovernanceSort)
								}
							>
								{SORT_OPTIONS.map((option) => (
									<DropdownMenuRadioItem
										key={option.value}
										value={option.value}
									>
										{option.label}
									</DropdownMenuRadioItem>
								))}
							</DropdownMenuRadioGroup>
						</DropdownMenuContent>
					</DropdownMenu>
				</div>
			</div>

			{resources.length > 0 ? (
				<div className="border-border flex h-11 shrink-0 items-center gap-2.5 border-b px-3">
					<Checkbox
						id={selectAllId}
						checked={isAllChecked}
						onCheckedChange={toggleAll}
					/>
					<Label
						htmlFor={selectAllId}
						className="text-muted-foreground flex-1 text-xs font-normal"
					>
						Select all shown
					</Label>
					{checked.length > 0 ? (
						<Button
							variant="destructive"
							size="sm"
							onClick={openDelete}
						>
							<Trash2 aria-hidden />
							Delete ({checked.length})
						</Button>
					) : null}
				</div>
			) : null}

			<div ref={setScroll} className="min-h-0 flex-1 overflow-y-auto">
				{resources.length === 0 ? (
					<div className="text-muted-foreground flex h-40 items-center justify-center p-3 text-center text-sm">
						{isLoading ? (
							<Spinner className="size-5" />
						) : appliedSearch ? (
							`Nothing matches ${appliedSearch}`
						) : (
							`There are no ${entry.label.toLowerCase()} ${nouns.plural} yet`
						)}
					</div>
				) : (
					<ul aria-label={entry.label}>
						{resources.map((resource) => {
							const isSelected = resource.id === selectedId;
							return (
								<li
									key={resource.id}
									className={cn(
										"border-border hover:bg-accent has-[button:focus-visible]:bg-accent flex items-center gap-2.5 border-b pl-3",
										isSelected && "bg-accent rounded-xl",
									)}
								>
									<Checkbox
										aria-label={`Select ${resource.name}`}
										checked={checkedIds.has(resource.id)}
										onCheckedChange={() =>
											toggleChecked(resource.id)
										}
									/>
									<button
										type="button"
										aria-current={isSelected || undefined}
										className="flex min-w-0 flex-1 items-center gap-2.5 py-2 pr-3 text-start focus-visible:outline-none"
										onClick={() => onSelect(resource)}
									>
										<GovernanceResourceIcon
											entry={entry}
											resource={resource}
											className="size-8"
										/>
										<span className="flex min-w-0 flex-1 flex-col">
											<span className="truncate text-sm font-medium">
												{resource.name}
											</span>
											<span className="text-muted-foreground truncate font-mono text-xs">
												id: {resource.id}
											</span>
										</span>
									</button>
								</li>
							);
						})}
					</ul>
				)}
				{resources.length > 0 && isLoading ? (
					<div className="flex justify-center py-3">
						<Spinner className="size-4" />
					</div>
				) : null}
			</div>

			<DeleteGovernanceResourcesDialog
				open={isDeleteOpen}
				entry={entry}
				resources={deleteTargets}
				onCancel={() => setIsDeleteOpen(false)}
				onDeleted={handleDeleted}
			/>
		</aside>
	);
};
