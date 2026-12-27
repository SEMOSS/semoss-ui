import { CheckIcon } from "lucide-react";
import type React from "react";
import { useCallback, useEffect, useRef, useState } from "react";
import { useTranslation } from "@semoss/i18n";
import { useSessionIteratorPixel } from "@semoss/sdk/react";
import { Alert, AlertAction, AlertDescription } from "@semoss/ui/alert";
import { Button } from "@semoss/ui/button";
import {
	Combobox,
	ComboboxContent,
	ComboboxEmpty,
	ComboboxItem,
	ComboboxList,
	ComboboxSearch,
	ComboboxSelectTrigger,
} from "@semoss/ui/combobox";
import { useDebouncedValue } from "@semoss/ui/hooks/use-debounced-value";
import { useInfiniteScroll } from "@semoss/ui/hooks/use-infinite-scroll";
import type { PopoverContent } from "@semoss/ui/popover";
import { Spinner } from "@semoss/ui/spinner";
import { cn } from "@semoss/ui/utils";
import type { Project } from "../../types";
import { AppCatalogAvatar } from "../app-catalog-avatar";

/** Props for {@link ProjectSelect}. */
export interface ProjectSelectProps {
	/** Connect the trigger to its visible field label. */
	id?: string;
	/** Field description announced when the trigger receives focus. */
	"aria-describedby"?: string;
	/** Whether the field has a problem, for assistive technology. */
	"aria-invalid"?: boolean;
	/** Focuses the trigger, as a form does for a field with a problem. */
	ref?: React.Ref<HTMLButtonElement>;
	/** CSS classes for styling customization. */
	className?: string;
	/** Whether the select is disabled. */
	disabled?: boolean;
	/** Display name of the selected project. */
	name: string;

	/** Shown in `muted-foreground`, as Select's placeholder, while there is no name or none choice. Defaults to "Select". */
	placeholder?: string;
	/** ID of the selected project. */
	value: string;
	/** Callback invoked when selection changes. */
	onChange: (value: Project) => void;
	/** Filter projects by type (e.g., WORKSPACE, CODE, NOTEBOOK). */
	projectTypes?: Project["project_type"][];
	/** Additional metadata filters for the project query. */
	metaFilters?: unknown[];
	/** Set to false to hide projects tagged SYSTEM. Defaults to true. */
	showSystemProjects?: boolean;
	/**
	 * Lists every project through the admin read, for an admin in admin mode.
	 * Outside it the list is the projects the user can see.
	 */
	admin?: boolean;
	/**
	 * Lists only the projects the user owns, directly or through a team.
	 * Admin mode lists every project.
	 */
	isOwnedOnly?: boolean;
	/** Props forwarded to the PopoverContent component. */
	popoverContentProps?: React.ComponentProps<typeof PopoverContent>;
	/** Show the project ID under the project name instead of the description. */
	showProjectId?: boolean;
	/** Show each project's image beside its name, in the list and on the selected value. */
	showProjectImage?: boolean;
	/**
	 * Opens the list as a modal popover. Set it when the picker is inside a
	 * dialog: the list is rendered outside the dialog, which otherwise blocks
	 * scrolling it.
	 */
	modal?: boolean;
	/**
	 * Lets the user pick several projects without the list closing: each project
	 * picked is passed to onChange, and the projects with these ids are shown
	 * checked. The caller adds or takes off each one picked; `name` is what the
	 * trigger shows, such as how many are picked.
	 */
	selectedIds?: readonly string[];
	/**
	 * Offers a choice of no project, first in the list, with this label: for a
	 * picker that narrows something to one project or none, such as "All
	 * agents". It is chosen while `value` is empty.
	 */
	noneOption?: {
		/** The choice's label. */
		label: string;
		/** Called when the choice is picked. */
		onSelect: () => void;
		/** Whether it is the chosen one; defaults to `value` being empty. */
		selected?: boolean;
	};
	/**
	 * Further choices that are not a project, listed after the none option
	 * (such as "Default Agent"), each marked while `selected`.
	 */
	extraOptions?: {
		/** The choice's label. */
		label: string;
		/** Whether it is the chosen one. */
		selected: boolean;
		/** Called when the choice is picked. */
		onSelect: () => void;
	}[];
}

/**
 * Searchable, paginated project picker backed by MyProjects, or by
 * AdminMyProjects in admin mode, narrowed to the projects the user owns with
 * isOwnedOnly. The list is read in the session's insight, so the picker works
 * outside any `InsightProvider`.
 *
 * @name ProjectSelect
 * @return A project selector with filtering and infinite scrolling.
 */
export const ProjectSelect = ({
	id,
	"aria-describedby": ariaDescribedBy,
	"aria-invalid": ariaInvalid,
	ref,
	className,
	disabled,
	name,
	placeholder = "Select",
	value,
	onChange,
	projectTypes,
	metaFilters,
	showSystemProjects = true,
	admin = false,
	isOwnedOnly = false,
	popoverContentProps = {},
	showProjectId,
	showProjectImage = false,
	modal = false,
	noneOption,
	extraOptions,
	selectedIds,
}: ProjectSelectProps) => {
	const { t } = useTranslation("mcp");
	const [open, setOpen] = useState(false);
	const [search, setSearch] = useState("");
	const debouncedSearch = useDebouncedValue(search);

	const getProjects = useSessionIteratorPixel<Project[], Project>(
		(limit, offset) =>
			open
				? `META | ${admin ? "AdminMyProjects" : "MyProjects"}(${
						debouncedSearch
							? `filterWord=${JSON.stringify(debouncedSearch)}, `
							: ""
					}${
						projectTypes
							? `projectType=${JSON.stringify(projectTypes)}, `
							: ""
					}${
						metaFilters
							? `metaFilters=${JSON.stringify(metaFilters)}, `
							: ""
					}${
						isOwnedOnly && !admin
							? "effectivePermissions=[1], "
							: ""
					}limit=[${limit}], offset=[${offset}]);`
				: "",
		(response) => (response.length === 0 ? -1 : Infinity),
		(response) =>
			showSystemProjects
				? response
				: response.filter(({ tag }) =>
						Array.isArray(tag)
							? !tag.includes("SYSTEM")
							: tag !== "SYSTEM",
					),
		{ limit: 15 },
		[
			open,
			admin,
			isOwnedOnly,
			showSystemProjects,
			debouncedSearch,
			JSON.stringify(projectTypes),
			JSON.stringify(metaFilters),
		],
	);

	const nextRef = useRef(getProjects.next);
	useEffect(() => {
		nextRef.current = getProjects.next;
	}, [getProjects.next]);
	const handleNext = useCallback(() => {
		nextRef.current();
	}, []);
	const { setScroll } = useInfiniteScroll({
		disabled:
			getProjects.isLoading ||
			getProjects.isError ||
			!getProjects.hasMore ||
			!open,
		onNext: handleNext,
	});
	const listRef = useCallback(
		(node: HTMLDivElement | null) => {
			setScroll(node);
		},
		[setScroll],
	);

	const toLabel = (project: Project) =>
		project.project_display_name || project.project_name || "";
	// the picked project may not be in the loaded page, so it is stood in for by its id and name
	const toStub = (projectId: string): Project =>
		getProjects.data.find((p) => p.project_id === projectId) ??
		({
			project_id: projectId,
			project_display_name: name,
			project_name: name,
		} as Project);
	const selectedValue = selectedIds
		? selectedIds.map(toStub)
		: value
			? toStub(value)
			: null;

	const handleValueChange = (next: Project | Project[] | null) => {
		if (selectedIds) {
			// several picks: the one added or taken off is the one handed on
			const nextIds = (next as Project[]).map((p) => p.project_id);
			const changed = [
				...nextIds.filter((i) => !selectedIds.includes(i)),
				...selectedIds.filter((i) => !nextIds.includes(i)),
			][0];
			const project = (next as Project[]).find(
				(p) => p.project_id === changed,
			);
			onChange(project ?? toStub(changed));
			return;
		}
		if (next) {
			onChange(next as Project);
		}
	};

	const options = debouncedSearch
		? []
		: [
				...(noneOption
					? [
							{
								...noneOption,
								selected: noneOption.selected ?? !value,
							},
						]
					: []),
				...(extraOptions ?? []),
			];

	return (
		<Combobox<Project, boolean>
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
			// the pixel searches, so Combobox does no filtering; the listed projects are the items so
			// the popup knows when it is empty
			items={getProjects.data}
			filter={null}
			autoComplete="none"
			itemToStringLabel={toLabel}
			isItemEqualToValue={(a, b) => a.project_id === b.project_id}
			modal={modal}
		>
			<ComboboxSelectTrigger
				ref={ref}
				id={id}
				type="button"
				role="combobox"
				aria-describedby={ariaDescribedBy}
				aria-invalid={ariaInvalid}
				disabled={disabled}
				className={cn("w-full min-w-0 overflow-hidden", className)}
			>
				<div className="flex w-full min-w-0 items-center gap-2 overflow-hidden">
					{showProjectImage && value ? (
						<AppCatalogAvatar
							projectId={value}
							name={name}
							className="size-5 shrink-0 rounded text-xs"
						/>
					) : null}
					{name || (!value && noneOption?.label) ? (
						<span className="min-w-0 truncate">
							{name || noneOption?.label}
						</span>
					) : (
						<span className="text-muted-foreground min-w-0 truncate">
							{placeholder}
						</span>
					)}
				</div>
			</ComboboxSelectTrigger>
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
					{getProjects.isError ? (
						<Alert variant="destructive">
							<AlertDescription>
								{t("selector.loadError")}
							</AlertDescription>
							<AlertAction>
								<Button
									type="button"
									variant="secondary"
									size="sm"
									onClick={getProjects.reset}
								>
									{t("selector.retry")}
								</Button>
							</AlertAction>
						</Alert>
					) : (
						<ComboboxEmpty>
							{getProjects.isLoading &&
							getProjects.data.length === 0 ? (
								<Spinner />
							) : (
								"Not Found"
							)}
						</ComboboxEmpty>
					)}
					{options.map((option) => (
						<ComboboxItem
							key={option.label}
							value={`__option__${option.label}`}
							onClick={() => {
								option.onSelect();
								setOpen(false);
							}}
						>
							<span className="flex-1 truncate">
								{option.label}
							</span>
							{option.selected ? (
								<span className="pointer-events-none absolute end-2 flex size-4 items-center justify-center">
									<CheckIcon
										aria-hidden="true"
										className="text-foreground size-4"
									/>
								</span>
							) : null}
						</ComboboxItem>
					))}
					{getProjects.data.map((project) => (
						<ComboboxItem key={project.project_id} value={project}>
							{showProjectImage ? (
								<AppCatalogAvatar
									projectId={project.project_id}
									name={toLabel(project)}
									className="size-6 shrink-0 rounded-md text-xs"
								/>
							) : null}
							<div className="flex flex-1 flex-col truncate">
								<span className="truncate">
									{toLabel(project)}
								</span>
								{showProjectId ? (
									<span className="text-muted-foreground truncate text-xs">
										id: {project.project_id}
									</span>
								) : project.description ? (
									<span className="text-muted-foreground truncate text-xs">
										{project.description}
									</span>
								) : null}
							</div>
						</ComboboxItem>
					))}
					{getProjects.isLoading && getProjects.data.length > 0 ? (
						<div className="flex items-center justify-center py-2">
							<Spinner className="size-4" />
						</div>
					) : null}
				</ComboboxList>
			</ComboboxContent>
		</Combobox>
	);
};
