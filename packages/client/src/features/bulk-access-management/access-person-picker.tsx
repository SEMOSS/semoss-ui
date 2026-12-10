import { Check, ChevronDown, UserPlus } from "lucide-react";
import { useEffect, useId, useState } from "react";
import {
	type AccessPerson,
	searchForUser,
	type UserSearchResult,
} from "@semoss/sdk";
import { useIteratorApi } from "@semoss/sdk/react";
import { Button } from "@semoss/ui/button";
import {
	Command,
	CommandGroup,
	CommandInput,
	CommandItem,
	CommandList,
} from "@semoss/ui/command";
import { useDebouncedValue } from "@semoss/ui/hooks/use-debounced-value";
import { Popover, PopoverContent, PopoverTrigger } from "@semoss/ui/popover";
import { Spinner } from "@semoss/ui/spinner";
import { cn } from "@semoss/ui/utils";
import { getErrorMessage } from "@semoss/utility/error";
import { AccessIdentity } from "./access-identity";

/** People read per page of the app's people */
const PAGE_SIZE = 25;

/** People shown from the organization's directory */
const DIRECTORY_LIMIT = 20;

/** Shortest search sent to the directory, which lists everyone for an empty one */
const MIN_DIRECTORY_SEARCH = 2;

/** A status line inside the results */
const STATUS_CLASS =
	"flex items-center gap-2 px-2 py-3 text-muted-foreground text-sm";

/** What the directory search found */
interface DirectoryResults {
	/** The people, or empty */
	people: AccessPerson[];
	/** Why the search failed, or null */
	error: string | null;
}

const NO_RESULTS: DirectoryResults = { people: [], error: null };

/**
 * @param result - a search result
 * @returns the person, or null when the result has no login type to add them with
 */
const toPerson = (result: UserSearchResult): AccessPerson | null =>
	result.type
		? {
				category: "USER",
				id: result.id,
				type: result.type,
				name: result.name,
				email: result.email,
			}
		: null;

/**
 * @param person - a person
 * @returns the key that tells people apart, since two people can share an id on
 * different logins
 */
const getPersonKey = (person: AccessPerson): string =>
	`${person.type}:${person.id}`;

/**
 * @param person - a person
 * @returns the text the person is shown by
 */
const getPersonLabel = (person: AccessPerson): string =>
	person.name || person.email || person.id;

/** Props for {@link AccessPersonPicker}. */
export interface AccessPersonPickerProps {
	/** The people picked so far, in the order they were picked */
	selected: AccessPerson[];
	/** Called with the people picked after each pick or removal */
	onSelectedChange: (people: AccessPerson[]) => void;
	/** Whether the organization's Microsoft directory can be searched too */
	isDirectoryAvailable: boolean;
	/** Whether the changes already list a person, so they cannot be picked */
	isStaged: (person: AccessPerson) => boolean;
	/** Disables picking, such as when only admins can give access */
	disabled?: boolean;
	/** Whether the picker shows as invalid, after an Add with no one picked */
	invalid?: boolean;
	/** The id of the text that describes the picker, such as its error */
	describedBy?: string;
}

/**
 * Picks people to add to a list of changes, as a search one line high, so the
 * controls beside it stay level with it; the people picked are shown apart
 * from it (`AccessPersonPicks`). The app's existing users are listed as soon
 * as it opens, and a search narrows them; when the directory is available, the
 * same search also looks through the whole organization, under its own
 * heading. Picking keeps the search open, so several people can be picked in a
 * row.
 */
export const AccessPersonPicker = ({
	selected,
	onSelectedChange,
	isDirectoryAvailable,
	isStaged,
	disabled = false,
	invalid = false,
	describedBy,
}: AccessPersonPickerProps) => {
	const listId = useId();
	const [isOpen, setIsOpen] = useState(false);
	const [search, setSearch] = useState("");
	const debouncedSearch = useDebouncedValue(search.trim(), 300);
	const [existingError, setExistingError] = useState<string | null>(null);
	const [directory, setDirectory] = useState<DirectoryResults>(NO_RESULTS);
	const [isSearchingDirectory, setIsSearchingDirectory] = useState(false);
	const isDirectorySearch =
		isOpen &&
		isDirectoryAvailable &&
		debouncedSearch.length >= MIN_DIRECTORY_SEARCH;
	const selectedKeys = new Set(selected.map(getPersonKey));

	// a page keeps the people with no login type, so a full page still reads the next one
	const existing = useIteratorApi<AccessPerson | null>(
		async (limit, offset) => {
			try {
				const results = await searchForUser(debouncedSearch, {
					limit,
					offset,
					msGraphLookup: false,
				});
				setExistingError(null);
				return results.map(toPerson);
			} catch (e) {
				setExistingError(getErrorMessage(e, "Could not load people"));
				throw e;
			}
		},
		{ limit: PAGE_SIZE, enabled: isOpen },
		[debouncedSearch],
	);
	const existingPeople = existing.data.flatMap((person) =>
		person ? [person] : [],
	);

	useEffect(() => {
		if (!isDirectorySearch) {
			setDirectory(NO_RESULTS);
			setIsSearchingDirectory(false);
			return;
		}
		let isStale = false;
		setIsSearchingDirectory(true);
		searchForUser(debouncedSearch, {
			limit: DIRECTORY_LIMIT,
			msGraphLookup: true,
		})
			.then((results) => {
				if (!isStale) {
					setDirectory({
						people: results.flatMap(
							(result) => toPerson(result) ?? [],
						),
						error: null,
					});
				}
			})
			.catch((e: unknown) => {
				if (!isStale) {
					setDirectory({
						people: [],
						error: getErrorMessage(e, "The search did not finish"),
					});
				}
			})
			.finally(() => {
				if (!isStale) {
					setIsSearchingDirectory(false);
				}
			});
		return () => {
			isStale = true;
		};
	}, [debouncedSearch, isDirectorySearch]);

	const toggle = (person: AccessPerson) => {
		const key = getPersonKey(person);
		onSelectedChange(
			selectedKeys.has(key)
				? selected.filter((item) => getPersonKey(item) !== key)
				: [...selected, person],
		);
	};

	/** One result: picking it adds it to the chips, or takes it out again */
	const renderOption = (person: AccessPerson, group: string) => {
		const key = getPersonKey(person);
		const isListed = isStaged(person);
		const isPicked = selectedKeys.has(key);
		const label = getPersonLabel(person);
		return (
			<CommandItem
				key={`${group}:${key}`}
				value={`${group}:${key}`}
				disabled={isListed}
				onSelect={() => toggle(person)}
				className="justify-between gap-3"
			>
				<AccessIdentity
					category="USER"
					type={person.type}
					name={label}
					id={person.id}
					email={person.email !== label ? person.email : null}
					compact
				/>
				{isListed ? (
					<span className="text-muted-foreground shrink-0 text-xs">
						In the List
					</span>
				) : isPicked ? (
					<span className="flex shrink-0 items-center gap-1 text-xs">
						<Check className="size-4" aria-hidden />
						Picked
					</span>
				) : null}
			</CommandItem>
		);
	};

	return (
		<Popover open={isOpen} onOpenChange={setIsOpen}>
			<PopoverTrigger
				render={
					<Button
						type="button"
						variant="outline"
						role="combobox"
						aria-label="Find people to add by name or email"
						aria-expanded={isOpen}
						aria-controls={listId}
						aria-invalid={invalid || undefined}
						aria-describedby={describedBy}
						disabled={disabled}
						className={cn(
							"text-muted-foreground w-full justify-between px-3 font-normal",
							invalid && "border-destructive",
						)}
					/>
				}
			>
				<span className="flex min-w-0 items-center gap-2">
					<UserPlus className="size-4" aria-hidden />
					<span className="truncate">
						Find people to add by name or email
					</span>
				</span>
				<ChevronDown className="size-4" aria-hidden />
			</PopoverTrigger>
			<PopoverContent
				align="start"
				className="w-(--anchor-width) min-w-72 p-0"
			>
				<Command shouldFilter={false}>
					<CommandInput
						aria-label="Search people by name or email"
						placeholder="Search people by name or email"
						value={search}
						onValueChange={setSearch}
					/>
					<CommandList id={listId} aria-label="People found">
						<CommandGroup heading="Existing Users">
							{existingError ? (
								<p role="alert" className={STATUS_CLASS}>
									{existingError}
								</p>
							) : existing.isLoading &&
								existingPeople.length === 0 ? (
								<p className={STATUS_CLASS}>
									<Spinner className="size-4" />
									Loading people...
								</p>
							) : existingPeople.length === 0 ? (
								<p className={STATUS_CLASS}>
									{debouncedSearch
										? "No existing users match"
										: "No people yet"}
								</p>
							) : (
								existingPeople.map((person) =>
									renderOption(person, "existing"),
								)
							)}
							{existingPeople.length > 0 && existing.hasMore ? (
								<CommandItem
									value="existing:show-more"
									disabled={existing.isLoading}
									onSelect={existing.next}
									className="text-muted-foreground justify-center"
								>
									{existing.isLoading ? (
										<Spinner className="size-4" />
									) : null}
									Show More Existing Users
								</CommandItem>
							) : null}
						</CommandGroup>
						{isDirectoryAvailable ? (
							<CommandGroup heading="Your Organization">
								{debouncedSearch.length <
								MIN_DIRECTORY_SEARCH ? (
									<p className={STATUS_CLASS}>
										Type at least {MIN_DIRECTORY_SEARCH}{" "}
										letters to search everyone in your
										organization.
									</p>
								) : directory.error ? (
									<p role="alert" className={STATUS_CLASS}>
										{directory.error}
									</p>
								) : isSearchingDirectory &&
									directory.people.length === 0 ? (
									<p className={STATUS_CLASS}>
										<Spinner className="size-4" />
										Searching...
									</p>
								) : directory.people.length === 0 ? (
									<p className={STATUS_CLASS}>
										No one in your organization matches
									</p>
								) : (
									directory.people.map((person) =>
										renderOption(person, "directory"),
									)
								)}
							</CommandGroup>
						) : null}
					</CommandList>
				</Command>
			</PopoverContent>
		</Popover>
	);
};
