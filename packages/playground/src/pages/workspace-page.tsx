import { ArrowUpDownIcon, ListFilterIcon } from "lucide-react";
import { observer } from "mobx-react-lite";
import { useState } from "react";
import { useNavigate } from "react-router";
import { useTranslation } from "@semoss/i18n";
import { useSessionIteratorPixel } from "@semoss/sdk/react";
import { usePlatformTheme } from "@semoss/shared";
import { Badge } from "@semoss/ui/badge";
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
import { Label } from "@semoss/ui/label";
import { Popover, PopoverContent, PopoverTrigger } from "@semoss/ui/popover";
import { SearchInput } from "@semoss/ui/search-input";
import { Spinner } from "@semoss/ui/spinner";
import { toast } from "@semoss/ui/toast";
import { Tooltip, TooltipContent, TooltipTrigger } from "@semoss/ui/tooltip";
import { H2, Muted } from "@semoss/ui/typography";
import { WorkspaceCard } from "@/components/workspace/workspace-card";
import { useChat } from "@/hooks/use-chat";
import type { App } from "@/types";

/**
 * The filters offered, in display order. The access filters keep the agents
 * whose effective permission is any of those chosen; Created by Me narrows to
 * the agents the user made, under any of their logins.
 */
const AGENT_FILTERS = ["createdByMe", "owner", "edit", "view"] as const;
type AgentFilter = (typeof AGENT_FILTERS)[number];

/** The permission level each access filter keeps. */
const FILTER_PERMISSIONS: Partial<Record<AgentFilter, number>> = {
	owner: 1,
	edit: 2,
	view: 3,
};

/** The orderings offered, in display order, with the sort each sends. */
const SORT_OPTIONS = {
	name: '{"PROJECTNAME": "ASC"}',
	newest: '{"DATECREATED": "DESC"}',
	edited: '{"DATELASTEDITED": "DESC"}',
} as const;
type SortOption = keyof typeof SORT_OPTIONS;

const PAGE_SIZE = 25;

const isSortOption = (value: string): value is SortOption =>
	value in SORT_OPTIONS;

/**
 * Build the pixel that lists one page of the user's agents: every agent they
 * can use, narrowed by the chosen filters.
 *
 * @param filters - The chosen filters; none for every agent.
 * @param search - What the user typed; empty for no search.
 * @param sort - The ordering.
 * @param limit - The page size.
 * @param offset - How many agents to skip.
 * @return The pixel.
 */
const buildCatalogPixel = (
	filters: readonly AgentFilter[],
	search: string,
	sort: SortOption,
	limit: number,
	offset: number,
): string => {
	const filterWord = search
		? `filterWord=["<encode>${search}</encode>"], `
		: "";
	const permissions = filters.flatMap((filter) => {
		const level = FILTER_PERMISSIONS[filter];
		return level === undefined ? [] : [level];
	});
	const permissionFilter =
		permissions.length > 0
			? `effectivePermissions=${JSON.stringify(permissions)}, `
			: "";
	const createdByMe = filters.includes("createdByMe")
		? "createdByMe=[true], "
		: "";
	return `META | MyProjects(${filterWord}projectType=["WORKSPACE"], ${permissionFilter}${createdByMe}sort=[${SORT_OPTIONS[sort]}], limit=[${limit}], offset=[${offset}])`;
};

/**
 * The user's permission on an agent, as the card shows it. A global agent the
 * user holds no grant on is one they can use but not change.
 *
 * @param app - The agent, as the list returns it.
 * @return The permission.
 */
const toCardPermission = (app: App): "OWNER" | "EDIT" | "READ_ONLY" =>
	app.permission === 1
		? "OWNER"
		: app.permission === 2
			? "EDIT"
			: "READ_ONLY";

/**
 * Renders the WorkspacePage, allowing users to access their workspace or discover new ones
 *
 * @component
 */
export const WorkspacePage = observer(() => {
	const { t } = useTranslation(["workspace", "notifications", "common"]);
	const navigate = useNavigate();
	const illustration =
		usePlatformTheme<"playground">().background.illustrations.workspace;

	const [filters, setFilters] = useState<AgentFilter[]>([]);
	const [sort, setSort] = useState<SortOption>("name");
	// SearchInput waits for typing to pause before it reports, so this is already debounced
	const [search, setSearch] = useState("");
	const { chat } = useChat();

	/**
	 * Get all of the workspaces with lazy loading
	 */
	const getWorkspaces = useSessionIteratorPixel<App[], App>(
		(limit, offset) =>
			buildCatalogPixel(filters, search, sort, limit, offset),
		(response) => {
			// if its less than the limit, we know its the end
			if (response.length < PAGE_SIZE) {
				return -1;
			}

			return Infinity;
		},
		(response) => {
			return response;
		},
		{
			limit: PAGE_SIZE,
		},
		[filters, search, sort],
	);

	/**
	 * Setup infinite scroll for the command list
	 */
	const { setScroll } = useInfiniteScroll({
		disabled: getWorkspaces.isLoading || !getWorkspaces.hasMore,
		onNext: () => {
			getWorkspaces.next();
		},
	});

	return (
		<div
			ref={(el) => {
				if (el) setScroll(el);
			}}
			className="@container h-full w-full overflow-y-auto"
		>
			<div className="mx-auto flex w-full max-w-5xl flex-col gap-6 px-4 py-6 sm:px-6">
				<div className="flex flex-wrap items-start justify-between gap-4">
					<div className="min-w-0 flex-1">
						<H2 className="text-2xl">
							{t("workspace:catalog.title")}
						</H2>
						<p className="text-muted-foreground mt-2 max-w-2xl text-sm">
							{t("workspace:catalog.description")}
						</p>
					</div>
					<Button onClick={() => navigate("/agent/new")}>
						{t("workspace:actions.createAgent")}
					</Button>
					{illustration && (
						<img
							src={illustration}
							alt={t("workspace:images.agentIllustration")}
							className="max-h-32 w-full rounded-xl object-cover"
						/>
					)}
				</div>

				<div className="flex flex-col gap-4">
					<div className="flex items-center gap-2">
						<SearchInput
							aria-label={t("common:buttons.search")}
							placeholder={t("common:buttons.search")}
							value={search}
							onValueChange={setSearch}
							className="min-w-0 flex-1"
						/>
						<Popover>
							<Tooltip>
								<TooltipTrigger
									render={
										<PopoverTrigger
											render={
												<Button
													variant="outline"
													size={
														filters.length > 0
															? "default"
															: "icon"
													}
													aria-label={t(
														"workspace:catalog.filters.label",
													)}
												/>
											}
										/>
									}
								>
									<ListFilterIcon />
									{filters.length > 0 && (
										<Badge>{filters.length}</Badge>
									)}
								</TooltipTrigger>
								<TooltipContent>
									{t("workspace:catalog.filters.label")}
								</TooltipContent>
							</Tooltip>
							<PopoverContent align="end" className="w-56">
								{AGENT_FILTERS.map((filter) => (
									<Label
										key={filter}
										className="flex items-center gap-2"
									>
										<Checkbox
											checked={filters.includes(filter)}
											onCheckedChange={(checked) =>
												setFilters((current) =>
													checked
														? [...current, filter]
														: current.filter(
																(f) =>
																	f !==
																	filter,
															),
												)
											}
										/>
										{t(
											`workspace:catalog.filters.${filter}`,
										)}
									</Label>
								))}
							</PopoverContent>
						</Popover>
						<DropdownMenu>
							<Tooltip>
								<TooltipTrigger
									render={
										<DropdownMenuTrigger
											render={
												<Button
													variant="outline"
													size="icon"
													aria-label={t(
														"workspace:catalog.sort.label",
													)}
												/>
											}
										/>
									}
								>
									<ArrowUpDownIcon />
								</TooltipTrigger>
								<TooltipContent>
									{t("workspace:catalog.sort.label")}
								</TooltipContent>
							</Tooltip>
							<DropdownMenuContent align="end">
								<DropdownMenuRadioGroup
									value={sort}
									onValueChange={(value) => {
										if (isSortOption(value)) setSort(value);
									}}
								>
									{(
										Object.keys(
											SORT_OPTIONS,
										) as SortOption[]
									).map((option) => (
										<DropdownMenuRadioItem
											key={option}
											value={option}
										>
											{t(
												`workspace:catalog.sort.${option}`,
											)}
										</DropdownMenuRadioItem>
									))}
								</DropdownMenuRadioGroup>
							</DropdownMenuContent>
						</DropdownMenu>
					</div>

					{getWorkspaces.isLoading &&
					getWorkspaces.data.length === 0 ? (
						<div className="flex items-center justify-center py-12">
							<Spinner />
						</div>
					) : getWorkspaces.data.length === 0 ? (
						<div className="flex items-center justify-center py-12">
							<Muted>{t("workspace:messages.noResults")}</Muted>
						</div>
					) : (
						<div className="grid grid-cols-1 gap-4 @2xl:grid-cols-2 @3xl:grid-cols-3">
							{getWorkspaces.data.map((w) => (
								<WorkspaceCard
									key={w.project_id}
									workspace={{
										workspace_id: w.project_id,
										name:
											w.project_display_name ||
											w.project_name,
										description: w.description ?? "",
									}}
									permission={toCardPermission(w)}
									dateCreated={w.project_date_created}
									onDeleteClick={async () => {
										try {
											await chat.deleteWorkspace(
												w.project_id,
											);

											getWorkspaces.reset();
										} catch (e) {
											toast.add({
												type: "error",
												title:
													e instanceof Error
														? e.message
														: t(
																"notifications:workspace.deleteError",
															),
											});
										}
									}}
								/>
							))}
						</div>
					)}

					{getWorkspaces.isLoading &&
						getWorkspaces.data.length > 0 && (
							<div className="flex items-center justify-center p-4">
								<Spinner className="size-4" />
							</div>
						)}
				</div>
			</div>
		</div>
	);
});
