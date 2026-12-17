import { CheckIcon, ChevronDown } from "lucide-react";
import type React from "react";
import { useCallback, useEffect, useRef, useState } from "react";
import { useTranslation } from "@semoss/i18n";
import { useSessionIteratorPixel } from "@semoss/sdk/react";
import {
	Button,
	Command,
	CommandEmpty,
	CommandGroup,
	CommandInput,
	CommandItem,
	CommandList,
	cn,
	Popover,
	PopoverContent,
	PopoverTrigger,
	Spinner,
	useDebouncedValue,
	useInfiniteScroll,
} from "@semoss/ui/next";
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
	};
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

	return (
		<Popover open={open && !disabled} onOpenChange={setOpen} modal={modal}>
			<PopoverTrigger asChild>
				<Button
					ref={ref}
					id={id}
					aria-describedby={ariaDescribedBy}
					aria-invalid={ariaInvalid}
					variant="outline"
					role="combobox"
					aria-expanded={open}
					disabled={disabled}
					className={cn(
						"border-input w-full min-w-0 justify-start overflow-hidden bg-transparent px-3 py-2",
						className,
					)}
				>
					<div className="flex w-full min-w-0 items-center gap-2 overflow-hidden">
						{showProjectImage && value ? (
							<AppCatalogAvatar
								projectId={value}
								name={name}
								className="size-5 shrink-0 rounded text-xs"
							/>
						) : null}
						<span className="min-w-0 truncate">
							{name || (!value && noneOption?.label) || "Select"}
						</span>
						<ChevronDown className="ms-auto inline-block! size-4 shrink-0 opacity-70" />
					</div>
				</Button>
			</PopoverTrigger>
			<PopoverContent
				{...popoverContentProps}
				className={cn(
					"w-[var(--radix-popover-trigger-width)] max-w-[var(--radix-popover-trigger-width)] min-w-64 p-0",
					popoverContentProps.className,
				)}
			>
				<Command shouldFilter={false}>
					<CommandInput
						placeholder="Search"
						value={search}
						onValueChange={setSearch}
					/>
					<CommandList ref={listRef}>
						{getProjects.isError ? (
							<div
								role="alert"
								className="flex items-center justify-between gap-2 p-2 text-sm"
							>
								{t("selector.loadError")}
								<Button
									type="button"
									variant="outline"
									size="sm"
									onClick={getProjects.reset}
								>
									{t("selector.retry")}
								</Button>
							</div>
						) : (
							<CommandEmpty>
								{getProjects.isLoading &&
								getProjects.data.length === 0 ? (
									<div className="flex items-center justify-center py-4">
										<Spinner />
									</div>
								) : (
									"Not Found"
								)}
							</CommandEmpty>
						)}
						<CommandGroup>
							{noneOption && !debouncedSearch ? (
								<CommandItem
									value="__none__"
									onSelect={() => {
										noneOption.onSelect();
										setOpen(false);
									}}
									className={cn(
										!value &&
											"bg-primary/10 data-[selected=true]:bg-primary/15",
									)}
								>
									<span className="flex-1 truncate">
										{noneOption.label}
									</span>
									{!value ? (
										<CheckIcon
											aria-hidden="true"
											className="text-primary ms-2 size-4 shrink-0"
											strokeWidth={3}
										/>
									) : null}
								</CommandItem>
							) : null}
							{getProjects.data.map((project) => {
								const displayName =
									project.project_display_name ||
									project.project_name;
								const isPicked = selectedIds
									? selectedIds.includes(project.project_id)
									: value === project.project_id;
								return (
									<CommandItem
										key={project.project_id}
										value={project.project_id}
										onSelect={() => {
											onChange(project);
											if (!selectedIds) {
												setOpen(false);
											}
										}}
										className={cn(
											isPicked &&
												"bg-primary/10 data-[selected=true]:bg-primary/15",
										)}
									>
										{showProjectImage ? (
											<AppCatalogAvatar
												projectId={project.project_id}
												name={displayName}
												className="me-2 size-6 shrink-0 rounded-md text-xs"
											/>
										) : null}
										<div className="flex flex-1 flex-col truncate">
											<span className="truncate">
												{displayName}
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
										{isPicked ? (
											<CheckIcon
												className="text-primary ms-2 size-4 shrink-0"
												strokeWidth={3}
											/>
										) : null}
										{selectedIds && isPicked ? (
											<span className="sr-only">
												, picked
											</span>
										) : null}
									</CommandItem>
								);
							})}
							{getProjects.isLoading &&
							getProjects.data.length > 0 ? (
								<div className="flex items-center justify-center py-2">
									<Spinner className="size-4" />
								</div>
							) : null}
						</CommandGroup>
					</CommandList>
				</Command>
			</PopoverContent>
		</Popover>
	);
};
