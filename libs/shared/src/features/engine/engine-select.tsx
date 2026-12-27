import type React from "react";
import { useCallback, useEffect, useRef, useState } from "react";
import { useIteratorPixel } from "@semoss/sdk/react";
import { Button } from "@semoss/ui/button";
import {
	Combobox,
	ComboboxContent,
	ComboboxEmpty,
	ComboboxItem,
	ComboboxList,
	ComboboxSearch,
	ComboboxSelectTrigger,
	ComboboxTrigger,
} from "@semoss/ui/combobox";
import { useDebouncedValue } from "@semoss/ui/hooks/use-debounced-value";
import { useInfiniteScroll } from "@semoss/ui/hooks/use-infinite-scroll";
import { Spinner } from "@semoss/ui/spinner";
import { cn } from "@semoss/ui/utils";
import type { Engine } from "../../types";
import { EngineOption } from "./engine-option";

// ============================================================================
// TypeScript Interfaces
// ============================================================================

/** Stands in for "no engine" in the list, so the none choice is an item like the others. */
const NONE_ENGINE = { engine_id: "" } as Engine;

/** Props for {@link EngineSelect}. */
export interface EngineSelectProps {
	/** Associates the trigger with a field label. */
	id?: string;
	/** CSS classes for styling customization */
	className?: string;

	/** Whether the select is disabled */
	disabled?: boolean;

	/** Display name of the selected engine */
	name: string;

	/** Shown in `muted-foreground`, as Select's placeholder, while there is no name. Defaults to "Select". */
	placeholder?: string;

	/** ID of the selected engine */
	value: string;

	/** Callback invoked when selection changes */
	onChange: (value: Engine) => void;

	/** Filter engines by type (e.g., MODEL, DATABASE, STORAGE) */
	engineTypes?: Engine["engine_type"][];

	/** Additional metadata filters for engine query */
	metaFilters?: unknown[];

	/**
	 * Lists every engine through the admin read, for an admin in admin mode.
	 * Outside it the list is the engines the user can see.
	 */
	admin?: boolean;

	/**
	 * Lists only the engines the user owns, directly or through a team.
	 * Admin mode lists every engine.
	 */
	isOwnedOnly?: boolean;

	/**
	 * The trigger's look: `field` (default) is a full-width outline field for forms; `ghost` is a
	 * compact ghost `sm` Button sized to its label, for toolbars such as a composer's model picker.
	 */
	triggerVariant?: "field" | "ghost";

	/** Where the list opens from the trigger, and any extra class for it. */
	popoverContentProps?: {
		align?: "start" | "center" | "end";
		side?: "top" | "bottom" | "left" | "right";
		className?: string;
	};

	/** Show the engine ID under the engine name instead of the description */
	showEngineId?: boolean;

	/** Show the engine subtype icon next to each option. Defaults to true. */
	showEngineIcon?: boolean;

	/** Optional icon rendered before the selected name in the trigger. */
	triggerIcon?: React.ReactNode;
	/**
	 * Opens the list as a modal popover. Set it when the picker is inside a
	 * dialog: the list is rendered outside the dialog, which otherwise blocks
	 * scrolling it.
	 */
	modal?: boolean;

	/**
	 * Lists these engines instead of reading the user's engines page by page,
	 * for a picker that offers only some of them, such as one subtype. The
	 * search then matches their names and ids, and engineTypes and
	 * metaFilters do not apply.
	 */
	engines?: Engine[];

	/** Offers a choice of no engine, first in the list, with this label. */
	noneOption?: {
		/** The choice's label, such as "Use the first route". */
		label: string;
		/** Called when the choice is picked. */
		onSelect: () => void;
	};

	/**
	 * The chosen engine when the list does not offer it, such as one that no
	 * longer fits the field: it shows first in the list, disabled, with the
	 * note under its name.
	 */
	unavailable?: { engine: Engine; note: string };

	/**
	 * Lets the user pick several engines without the list closing: each engine
	 * picked is passed to onChange, and the engines with these ids are shown
	 * checked. The caller adds or takes off each one picked; `name` is what the
	 * trigger shows, such as how many are picked.
	 */
	selectedIds?: readonly string[];

	/** Focuses the trigger, as a form does for a field with a problem. */
	ref?: React.Ref<HTMLButtonElement>;

	/** The ids of the elements that describe the field. */
	"aria-describedby"?: string;

	/** Whether the field has a problem, for assistive technology. */
	"aria-invalid"?: boolean;
}

// ============================================================================
// Main Component
// ============================================================================

/**
 * EngineSelect - A searchable dropdown for selecting SEMOSS engines
 *
 * Features:
 * - Lazy loading with pagination (15 items per page)
 * - Real-time search with debouncing
 * - Infinite scroll for large datasets
 * - Filter by engine type and metadata, or to the engines the user owns
 * - Every engine through AdminMyEngines in admin mode, or the user's own
 *   through MyEngines
 * - Displays engine name and description, or its id with showEngineId
 * - Or lists a given set of engines (engines), searched by name and id
 */
export const EngineSelect = ({
	id,
	className,
	disabled,
	name,
	placeholder = "Select",
	value,
	onChange,
	engineTypes,
	metaFilters,
	admin = false,
	isOwnedOnly = false,
	popoverContentProps = {},
	triggerVariant = "field",
	showEngineId,
	showEngineIcon = true,
	triggerIcon,
	modal = false,
	engines,
	noneOption,
	unavailable,
	selectedIds,
	ref,
	"aria-describedby": ariaDescribedBy,
	"aria-invalid": ariaInvalid,
}: EngineSelectProps) => {
	// ========================================================================
	// State & Hooks
	// ========================================================================

	const [open, setOpen] = useState(false);
	const [search, setSearch] = useState("");

	// Debounce search to avoid excessive queries while typing
	const debouncedSearch = useDebouncedValue(search);

	// ========================================================================
	// Lazy Loading Engine Data
	// ========================================================================

	/**
	 * Fetch engines with pagination and filtering
	 *
	 * Query construction:
	 * - filterWord: Text search across engine names/descriptions
	 * - engineTypes: Filter by engine type (MODEL, DATABASE, etc.)
	 * - metaFilters: Additional metadata-based filtering
	 * - effectivePermissions: Only the engines the user owns, with isOwnedOnly
	 * - limit/offset: Pagination parameters
	 *
	 * Only runs when popover is open to avoid unnecessary queries, and never
	 * when the caller gives the engines to list
	 */
	const getEngines = useIteratorPixel<Engine[], Engine>(
		(limit, offset) =>
			open && !engines
				? `META | ${admin ? "AdminMyEngines" : "MyEngines"}(${
						debouncedSearch
							? `filterWord=${JSON.stringify(debouncedSearch)}, `
							: ""
					} ${
						engineTypes
							? `engineTypes=${JSON.stringify(engineTypes)},`
							: ""
					} ${
						metaFilters
							? `metaFilters=${JSON.stringify(metaFilters)},`
							: ""
					} ${
						isOwnedOnly && !admin ? "effectivePermissions=[1]," : ""
					} limit=[${limit}], offset=[${offset}]);`
				: "",
		// Determine if there are more pages to load
		(response) => {
			// Keep loading until the backend returns an empty page.
			// Some engine queries can return partial pages (< limit) even when more
			// results exist, so "< limit means end" is not reliable here.
			if (response.length === 0) {
				return -1;
			}

			return Infinity;
		},
		// Transform response (pass through as-is)
		(response) => {
			return response;
		},
		{
			limit: 15, // Page size for lazy loading
		},
		[
			open,
			admin,
			isOwnedOnly,
			debouncedSearch,
			JSON.stringify(engineTypes),
			JSON.stringify(metaFilters),
		],
	);

	// ========================================================================
	// Infinite Scroll Setup
	// ========================================================================

	/**
	 * Stable onNext so useInfiniteScroll doesn't tear down the scroll listener
	 * on every render (getEngines.next changes whenever load state changes).
	 */
	const nextRef = useRef(getEngines.next);
	useEffect(() => {
		nextRef.current = getEngines.next;
	}, [getEngines.next]);
	const handleNext = useCallback(() => {
		nextRef.current();
	}, []);

	const { setScroll } = useInfiniteScroll({
		disabled:
			!!engines || getEngines.isLoading || !getEngines.hasMore || !open,
		onNext: handleNext,
	});

	// a given list is searched here; the user's engines are searched by the pixel
	const query = search.trim().toLowerCase();
	const listedEngines = engines
		? engines.filter(
				(engine) =>
					!query ||
					[
						engine.engine_display_name,
						engine.engine_name,
						engine.engine_id,
					].some((text) => text?.toLowerCase().includes(query)),
			)
		: getEngines.data;
	const isLoadingEngines = !engines && getEngines.isLoading;

	const listRef = useCallback(
		(node: HTMLDivElement | null) => {
			setScroll(node);
		},
		[setScroll],
	);

	// ========================================================================
	// Render
	// ========================================================================

	const isGhost = triggerVariant === "ghost";
	const triggerClassName = cn(
		isGhost
			? "max-w-44 min-w-0 justify-start overflow-hidden"
			: "w-full min-w-0 overflow-hidden",
		className,
	);
	const triggerBody = (
		<div className="flex w-full min-w-0 items-center gap-2 overflow-hidden">
			{triggerIcon}
			{name ? (
				<span className="min-w-0 truncate">{name}</span>
			) : (
				<span className="text-muted-foreground min-w-0 truncate">
					{placeholder}
				</span>
			)}
		</div>
	);
	const triggerProps = {
		ref,
		id,
		role: "combobox" as const,
		"aria-describedby": ariaDescribedBy,
		"aria-invalid": ariaInvalid,
		disabled,
	};

	// the list is searched by the pixel or here, so Combobox does no filtering of its own
	const toStub = (engineId: string): Engine =>
		listedEngines.find((e) => e.engine_id === engineId) ??
		({
			engine_id: engineId,
			engine_display_name: name,
			engine_name: name,
		} as Engine);
	const toLabel = (engine: Engine) =>
		engine.engine_display_name || engine.engine_name || "";
	const selectedValue = selectedIds
		? selectedIds.map(toStub)
		: value
			? toStub(value)
			: null;

	const handleValueChange = (next: Engine | Engine[] | null) => {
		if (selectedIds) {
			// several picks: the one added or taken off is the one handed on
			const nextIds = (next as Engine[]).map((e) => e.engine_id);
			const changed = [
				...nextIds.filter((i) => !selectedIds.includes(i)),
				...selectedIds.filter((i) => !nextIds.includes(i)),
			][0];
			const engine = (next as Engine[]).find(
				(e) => e.engine_id === changed,
			);
			onChange(engine ?? toStub(changed));
			return;
		}
		if (next) {
			onChange(next as Engine);
		}
	};

	return (
		<Combobox<Engine, boolean>
			multiple={!!selectedIds}
			value={selectedValue as never}
			onValueChange={handleValueChange as never}
			open={open && !disabled}
			onOpenChange={(next, details) => {
				// a multi pick keeps the list open
				if (!next && selectedIds && details.reason === "item-press") {
					return;
				}
				setOpen(next);
			}}
			inputValue={search}
			onInputValueChange={(text, details) => {
				if (details.reason === "input-change") setSearch(text);
			}}
			// the listed engines are the items, so the popup knows when it is empty and only then
			// shows ComboboxEmpty; without them Base UI treats every list as empty
			items={listedEngines}
			filter={null}
			autoComplete="none"
			itemToStringLabel={toLabel}
			isItemEqualToValue={(a, b) => a.engine_id === b.engine_id}
			modal={modal}
		>
			{isGhost ? (
				<ComboboxTrigger
					{...triggerProps}
					render={
						<Button
							type="button"
							variant="ghost"
							size="sm"
							className={triggerClassName}
						/>
					}
				>
					{triggerBody}
				</ComboboxTrigger>
			) : (
				<ComboboxSelectTrigger
					{...triggerProps}
					type="button"
					className={triggerClassName}
				>
					{triggerBody}
				</ComboboxSelectTrigger>
			)}
			<ComboboxContent
				align={popoverContentProps.align}
				side={popoverContentProps.side}
				className={cn(
					"w-[var(--anchor-width)] max-w-[var(--anchor-width)] min-w-64",
					popoverContentProps.className,
				)}
			>
				<ComboboxSearch placeholder="Search" />
				<ComboboxList ref={listRef}>
					<ComboboxEmpty>
						{isLoadingEngines && listedEngines.length === 0 ? (
							<Spinner />
						) : (
							"Not Found"
						)}
					</ComboboxEmpty>
					{noneOption && !query && (
						<ComboboxItem
							value={NONE_ENGINE}
							onClick={() => {
								noneOption.onSelect();
								setOpen(false);
							}}
						>
							<span className="flex-1 truncate">
								{noneOption.label}
							</span>
						</ComboboxItem>
					)}
					{unavailable &&
						unavailable.engine.engine_id === value &&
						!query && (
							<ComboboxItem value={unavailable.engine} disabled>
								<EngineOption
									engineId={value}
									name={toLabel(unavailable.engine)}
									engineType={unavailable.engine.engine_type}
									engineSubtype={
										unavailable.engine.engine_subtype
									}
									description={unavailable.note}
									showEngineIcon={showEngineIcon}
								/>
							</ComboboxItem>
						)}
					{listedEngines.map((engine) => (
						<ComboboxItem key={engine.engine_id} value={engine}>
							<EngineOption
								engineId={engine.engine_id}
								name={toLabel(engine)}
								engineType={engine.engine_type}
								engineSubtype={engine.engine_subtype}
								description={engine.description}
								showEngineId={showEngineId}
								showEngineIcon={showEngineIcon}
							/>
						</ComboboxItem>
					))}
					{isLoadingEngines && listedEngines.length > 0 && (
						<div className="flex items-center justify-center py-2">
							<Spinner className="size-4" />
						</div>
					)}
				</ComboboxList>
			</ComboboxContent>
		</Combobox>
	);
};
