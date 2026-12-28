import { useState } from "react";
import { useIteratorPixel } from "@semoss/sdk/react";
import { Button } from "@semoss/ui/button";
import {
	Command,
	CommandInput,
	CommandItem,
	CommandList,
	CommandLoading,
} from "@semoss/ui/command";
import { useDebouncedValue } from "@semoss/ui/hooks/use-debounced-value";
import { useInfiniteScroll } from "@semoss/ui/hooks/use-infinite-scroll";
import { Spinner } from "@semoss/ui/spinner";
import { Muted } from "@semoss/ui/typography";
import { getErrorMessage } from "@semoss/utility/error";
import { parseUsageFilterOptions } from "@/api/enterprise-usage";
import {
	USAGE_OPTIONS_PAGE_SIZE,
	usageFilterOptionsPixel,
} from "@/api/enterprise-usage-requests";
import type { UsageEntity, UsageFilterDimension } from "./usage.types";
import { UsageEntityOption } from "./usage-entity-option";

/** Why a search cannot be sent, or an empty string when it can. */
function searchProblem(
	dimension: UsageFilterDimension,
	search: string,
): string {
	try {
		usageFilterOptionsPixel(dimension, search);
		return "";
	} catch (error) {
		return getErrorMessage(error, "Invalid Search");
	}
}

/** Props for {@link UsageEntityChoices}. */
export interface UsageEntityChoicesProps {
	/** What the choices are: people, apps or engines. */
	dimension: UsageFilterDimension;
	/** The filter's name, such as User. */
	label: string;
	/** The id of the whole, which the filter's trigger refers to. */
	popupId: string;
	/** The exact id the filter holds, or an empty string for all. */
	selectedId: string;
	/** Called with the id picked, or an empty string for all. */
	onSelect: (id: string) => void;
}

/**
 * The searchable list of an entity filter. It reads the catalog a page at a
 * time, the next one when the list is scrolled near its end, and starts over
 * when the search changes: the earlier matches stay, dimmed and not to be
 * picked, until the new ones arrive. It also offers the searched text as an
 * exact id, for an entity the catalog no longer has.
 */
export function UsageEntityChoices({
	dimension,
	label,
	popupId,
	selectedId,
	onSelect,
}: UsageEntityChoicesProps) {
	const [search, setSearch] = useState("");
	const debounced = useDebouncedValue(search);
	// the search the rows answer, or null before the first page
	const [loadedSearch, setLoadedSearch] = useState<string | null>(null);
	const problem = searchProblem(dimension, search);
	const choices = useIteratorPixel<unknown, UsageEntity>(
		(limit, offset) =>
			problem || debounced !== search
				? ""
				: usageFilterOptionsPixel(dimension, search, offset / limit),
		// the catalog says whether there is another page, not how many rows it has
		(response) =>
			parseUsageFilterOptions(response).hasMore
				? Number.POSITIVE_INFINITY
				: -1,
		(response) => parseUsageFilterOptions(response).rows,
		{
			limit: USAGE_OPTIONS_PAGE_SIZE,
			onSuccess: () => setLoadedSearch(search),
		},
		[dimension, search],
	);
	const error = problem || choices.error?.message || "";
	const isCurrent = loadedSearch === search && debounced === search;
	const isLoading = !error && (!isCurrent || choices.isLoading);
	// after a failure, only the rows of this search stay: the pages before it
	const rows =
		loadedSearch === null || (error && !isCurrent) ? [] : choices.data;
	const { setScroll, resetScroll } = useInfiniteScroll({
		disabled: isLoading || Boolean(error) || !choices.hasMore,
		onNext: choices.next,
	});
	const exactId = search.trim();
	return (
		<Command id={popupId} shouldFilter={false}>
			<CommandInput
				aria-label={`Search ${label}s By Name Or ID`}
				placeholder="Search Name Or ID"
				value={search}
				maxLength={255}
				onValueChange={(next) => {
					setSearch(next);
					resetScroll();
				}}
			/>
			<CommandList
				ref={setScroll}
				label={`${label} Choices`}
				aria-busy={isLoading}
			>
				{!exactId && (
					<CommandItem
						value="all"
						data-checked={!selectedId}
						onSelect={() => onSelect("")}
					>
						All {label}s
					</CommandItem>
				)}
				{rows.map((option) => (
					<CommandItem
						key={`${option.id}-${option.type}`}
						value={`${option.id}-${option.type}`}
						data-checked={option.id === selectedId}
						disabled={!isCurrent}
						onSelect={() => onSelect(option.id)}
						className="min-h-11"
					>
						<UsageEntityOption
							dimension={dimension}
							entity={option}
						/>
					</CommandItem>
				))}
				{isLoading && (
					<CommandLoading label="Loading Choices">
						<Spinner className="mx-auto" />
					</CommandLoading>
				)}
				{error && (
					<div role="alert" className="p-3 text-sm">
						{error}{" "}
						{!problem && (
							<Button
								type="button"
								variant="link"
								onClick={choices.reset}
							>
								Retry
							</Button>
						)}
					</div>
				)}
				{!isLoading && !error && rows.length === 0 && (
					<Muted className="block p-3 text-sm">
						No Registered Matches
					</Muted>
				)}
				{exactId && !problem && (isCurrent || error) && (
					<CommandItem
						value="manual-id"
						onSelect={() => onSelect(exactId)}
					>
						Use Exact ID: {exactId}
					</CommandItem>
				)}
			</CommandList>
			{dimension === "user" && (
				<Muted className="block border-t px-3 py-2 text-xs">
					Usage Matches The User ID Across Authentication Types.
				</Muted>
			)}
		</Command>
	);
}
