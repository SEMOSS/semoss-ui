import { Bot, PlusIcon, SearchIcon, XIcon } from "lucide-react";
import { useState } from "react";
import { useTranslation } from "@semoss/i18n";
import { useIteratorPixel, usePixel } from "@semoss/sdk/react";
import { Alert, AlertDescription } from "@semoss/ui/alert";
import { Button } from "@semoss/ui/button";
import { useDebouncedValue } from "@semoss/ui/hooks/use-debounced-value";
import { useInfiniteScroll } from "@semoss/ui/hooks/use-infinite-scroll";
import { useIsMobile } from "@semoss/ui/hooks/use-mobile";
import {
	InputGroup,
	InputGroupAddon,
	InputGroupInput,
} from "@semoss/ui/input-group";
import { ScrollArea, ScrollBar } from "@semoss/ui/scroll-area";
import { Spinner } from "@semoss/ui/spinner";
import { surfaceVariants } from "@semoss/ui/surface";
import { Tooltip, TooltipContent, TooltipTrigger } from "@semoss/ui/tooltip";
import { Muted } from "@semoss/ui/typography";
import { cn } from "@semoss/ui/utils";
import { CatalogPickerEmpty } from "../../components/catalog-picker-empty";
import { useScrollAreaViewport } from "../../components/use-scroll-area-viewport";
import type {
	App,
	CatalogDependency,
	Engine,
	MCP,
	MCPConfig,
} from "../../types";
import { MCPCard } from "./mcp-card";
import { MCPListItem } from "./mcp-list-item";
import {
	catalogDependencyToMCP,
	engineProjectToMCP,
	getDepEffectivePermission,
	getMcpTypeIcon,
} from "./mcp-utils";

interface MCPSelectorProps {
	/** Compact list for constrained pickers; existing consumers retain cards. */
	presentation?: "cards" | "list";
	/**
	 * List only: splits rows into "Added" and "Available" groups (default). Pass false for one
	 * flat list in catalog order, as in a picker dialog that applies on "Done", where a row
	 * should not jump between groups as it is checked.
	 */
	groupSelected?: boolean;
	/** Type of mcp */
	type: "TOOLBOX" | "KNOWLEDGE";

	/** Workspace data for editing (optional) */
	values: MCPConfig[];

	/** Track if disabled */
	disabled?: boolean;

	/** Callback that is fired when the form is closed or submitted. If it is successful, it will return an id */
	onChange: (values: MCPConfig[]) => void;

	/**
	 * Extra classes applied to the selector's root container. Callers that
	 * render the selector inline (not inside a height-constrained parent like
	 * the MCP overlay) should set a concrete height here, e.g. `h-[420px]`.
	 */
	className?: string;

	/**
	 * Optional hook for the "+" (create knowledge) action. When provided, the
	 * button calls this instead of opening the standalone NewKnowledgeOverlay
	 * Dialog. Callers already rendering inside a modal (e.g. MCPOverlay)
	 * should pass this to host the create flow themselves and avoid stacking
	 * Dialogs. Knowledge selectors only.
	 */
	onRequestCreateKnowledge?: () => void;

	/**
	 * Autofocus the search input on mount. Off by default — when multiple
	 * selectors render together on a page (e.g. WorkspaceForm), autofocus
	 * would steal the page scroll. Modal hosts that render one selector at
	 * a time should opt in.
	 */
	autoFocus?: boolean;

	/**
	 * Feature flag to enable knowledge MCP filtering. When true, applies
	 * MCP tag filter to engine queries. Defaults to true.
	 */
	enableKnowledgeMCP?: boolean;

	/**
	 * When false, hides items tagged SYSTEM from the TOOLBOX list (both engines
	 * and projects). Defaults to true (show all).
	 */
	showSystemTools?: boolean;

	/**
	 * Optional callback to generate an external platform URL for each MCP.
	 * When provided, MCPCards will show an external link icon.
	 */
	getPlatformUrl?: (mcp: MCP) => string;

	/** Optional workspace ID. When provided, GetCatalogDependencies is fetched
	 *  and any configured deps the user cannot access are injected into the grid. */
	workspaceId?: string;
}

/**
 * Renders the MCPSelector component for selecting mcps within an agent
 */
export const MCPSelector: React.FC<MCPSelectorProps> = ({
	type,
	presentation = "cards",
	groupSelected = true,
	values,
	disabled,
	onChange,
	className,
	onRequestCreateKnowledge,
	autoFocus = false,
	enableKnowledgeMCP = true,
	showSystemTools = true,
	getPlatformUrl,
	workspaceId,
}) => {
	const { t } = useTranslation("mcp");
	const isMobile = useIsMobile();
	const [search, setSearch] = useState<string>("");

	const debouncedSearch = useDebouncedValue(search);
	const applyEngineMCPFilter = type === "TOOLBOX" || enableKnowledgeMCP;

	const hasSystemTag = (tag: string | string[] | undefined): boolean => {
		if (!tag) return false;
		return Array.isArray(tag) ? tag.includes("SYSTEM") : tag === "SYSTEM";
	};

	// track the selected one
	const selected = values.reduce(
		(acc, curr) => {
			acc[curr.id] = curr;
			return acc;
		},
		{} as Record<string, MCPConfig>,
	);

	/**
	 * Engines source. KNOWLEDGE only ever uses this (VECTOR engines).
	 * TOOLBOX combines this with a parallel MyProjects query below.
	 *
	 * Engines and projects each get their own iterator so the two paginate
	 * independently and stably; their differing response shapes are normalized
	 * by engineProjectToMCP.
	 */
	const getEngines = useIteratorPixel<Engine[], MCP>(
		(limit, offset) =>
			`META | MyEngines (metaKeys = ["tag", "description"], ${applyEngineMCPFilter ? `metaFilters=[{"tag":["MCP"]}], ` : ""}engineTypes=${type === "TOOLBOX" ? `["STORAGE", "DATABASE", "FUNCTION", "MODEL"]` : `["VECTOR"]`}, ${debouncedSearch ? `filterWord=${JSON.stringify(debouncedSearch)}, ` : ""}limit=[${limit}], offset=[${offset}])`,
		(response) => (response.length < 25 ? -1 : Infinity),
		(response) =>
			response
				.filter(
					(item) =>
						type !== "TOOLBOX" ||
						showSystemTools ||
						!hasSystemTag(item.tag),
				)
				.map(engineProjectToMCP),
		{ limit: 25 },
		[debouncedSearch, applyEngineMCPFilter, type, showSystemTools],
	);

	/**
	 * Projects source — TOOLBOX only. The MCP tag filter does double
	 * duty: per platform business logic, projects tagged MCP and
	 * projects of type WORKSPACE are mutually exclusive, so we don't
	 * need a separate workspace filter to keep agents out of here.
	 */
	const getProjects = useIteratorPixel<
		(App & { tag?: string | string[] })[],
		MCP
	>(
		(limit, offset) =>
			type === "TOOLBOX"
				? `META | MyProjects (metaKeys = ["tag", "description"], metaFilters=[{"tag":["MCP"]}], ${debouncedSearch ? `filterWord=${JSON.stringify(debouncedSearch)}, ` : ""}limit=[${limit}], offset=[${offset}])`
				: "",
		(response) => (response.length < 25 ? -1 : Infinity),
		(response) =>
			response
				.filter((item) => showSystemTools || !hasSystemTag(item.tag))
				.map(engineProjectToMCP),
		{ limit: 25 },
		[debouncedSearch, type, showSystemTools],
	);

	/**
	 * Combined list. Engines and projects are braided pairwise
	 * (engine[i], project[i], engine[i+1], project[i+1], ...); when
	 * one source runs longer, its remaining items just append at the
	 * end. Order within each source is whatever the reactor returns
	 * — neither is sorted today.
	 */
	const combinedData: MCP[] = [];
	for (
		let i = 0;
		i < Math.max(getEngines.data.length, getProjects.data.length);
		i++
	) {
		const e = getEngines.data[i];
		const p = getProjects.data[i];
		if (e) combinedData.push(e);
		if (p) combinedData.push(p);
	}
	const isLoading = getEngines.isLoading || getProjects.isLoading;
	const hasMore = getEngines.hasMore || getProjects.hasMore;

	const getDependencies = usePixel<{
		dependencies: CatalogDependency[];
		dependencyIds: string[];
	}>(
		workspaceId
			? `GetCatalogDependencies(catalogId=${JSON.stringify(workspaceId)});`
			: "",
	);

	/**
	 * Setup infinite scroll for the command list. Each scroll-to-bottom
	 * advances whichever sources still have more.
	 */
	const { setScroll } = useInfiniteScroll({
		disabled: isLoading || !hasMore,
		onNext: () => {
			if (getEngines.hasMore) getEngines.next();
			if (getProjects.hasMore) getProjects.next();
		},
	});
	const scrollRef = useScrollAreaViewport(setScroll);

	// Inaccessible deps: configured on this workspace but not in the user's
	// accessible pool (MyEngines/MyProjects). Only computed once the first
	// page has loaded to avoid false positives during the initial fetch.
	const isInitialLoading = isLoading && combinedData.length === 0;
	const accessibleIds = new Set(combinedData.map((m) => m.id));

	const inaccessibleDeps = (() => {
		if (!getDependencies.data || isInitialLoading) return [];
		const topLevelIds = new Set(getDependencies.data.dependencyIds ?? []);
		return (getDependencies.data.dependencies ?? [])
			.filter((dep) => topLevelIds.has(dep.catalog_id))
			.filter((dep) =>
				type === "KNOWLEDGE"
					? dep.catalog_type === "VECTOR"
					: dep.catalog_type !== "VECTOR",
			)
			.filter((dep) => !accessibleIds.has(dep.catalog_id));
	})();

	/**
	 * Select a mcp
	 */
	const onSelect = (mcp: MCPConfig) => {
		if (disabled) return;
		// copy for react
		const updated = {
			...selected,
		};

		if (Object.hasOwn(updated, mcp.id)) {
			// Workspace-inherited MCPs can't be removed from a room here
			// (they live on the agent). The card disables click for these,
			// but guard the path defensively for the chip-X route too.
			if (
				updated[mcp.id].fromWorkspace ||
				updated[mcp.id].fromRoom ||
				updated[mcp.id].type === "ROOM"
			) {
				return;
			}
			delete updated[mcp.id];
		} else {
			// add it
			updated[mcp.id] = mcp;
		}

		onChange(Object.values(updated));
	};

	if (presentation === "list") {
		const query = search.trim().toLocaleLowerCase();
		const catalog = new Map([
			...inaccessibleDeps.map(
				(dep) => [dep.catalog_id, catalogDependencyToMCP(dep)] as const,
			),
			...combinedData.map((item) => [item.id, item] as const),
		]);
		const selectedItems = values.filter((item) =>
			item.name.toLocaleLowerCase().includes(query),
		);
		// Flat: selected entries the catalog has not loaded come first, then the catalog in order
		const flatItems = [
			...selectedItems.filter((item) => !catalog.has(item.id)),
			...[...catalog.values()].filter((item) =>
				item.name.toLocaleLowerCase().includes(query),
			),
		];
		const available = [...catalog.values()].filter(
			(item) =>
				!selected[item.id] &&
				item.name.toLocaleLowerCase().includes(query),
		);
		const renderItem = (item: MCPConfig, isSelected: boolean) => {
			const entry = catalog.get(item.id);
			const dependency = inaccessibleDeps.find(
				(dep) => dep.catalog_id === item.id,
			);
			return (
				<MCPListItem
					key={item.id}
					item={{ ...entry, ...item }}
					isSelected={isSelected}
					disabled={disabled}
					permission={
						dependency
							? getDepEffectivePermission(dependency)
							: entry?.permission
					}
					missingSubDependencies={
						dependency?.can_view_dependencies === false
					}
					platformUrl={entry && getPlatformUrl?.(entry)}
					onToggle={() => onSelect(item)}
				/>
			);
		};
		const hasError =
			getEngines.isError || (type === "TOOLBOX" && getProjects.isError);
		return (
			<div
				className={cn("flex h-full min-h-0 flex-col gap-2", className)}
			>
				<InputGroup>
					<InputGroupInput
						autoFocus={autoFocus}
						aria-label={t("selector.search")}
						placeholder={t("selector.search")}
						value={search}
						onChange={(event) => setSearch(event.target.value)}
					/>
					<InputGroupAddon>
						<SearchIcon aria-hidden="true" />
					</InputGroupAddon>
					{type === "KNOWLEDGE" && onRequestCreateKnowledge && (
						<InputGroupAddon align="inline-end">
							<Button
								type="button"
								variant="ghost"
								size="icon-sm"
								disabled={disabled}
								aria-label={t("selector.createKnowledgeSource")}
								onClick={onRequestCreateKnowledge}
							>
								<PlusIcon aria-hidden="true" />
							</Button>
						</InputGroupAddon>
					)}
				</InputGroup>
				{hasError && (
					<Alert variant="destructive">
						<AlertDescription>
							{t("selector.loadError")}
							<Button
								type="button"
								variant="outline"
								size="sm"
								onClick={() => {
									getEngines.reset();
									if (type === "TOOLBOX") getProjects.reset();
								}}
							>
								{t("selector.retry")}
							</Button>
						</AlertDescription>
					</Alert>
				)}
				<ScrollArea className="-mx-1 min-h-0 flex-1" ref={scrollRef}>
					{!groupSelected ? (
						<div className="flex flex-col gap-2 p-1">
							{flatItems.map((item) =>
								renderItem(item, Boolean(selected[item.id])),
							)}
							{isLoading && (
								<div className="flex justify-center p-4">
									<Spinner />
								</div>
							)}
							{!isLoading &&
								!hasError &&
								flatItems.length === 0 && (
									<CatalogPickerEmpty
										title={t(
											type === "TOOLBOX"
												? "selector.noToolboxesFound"
												: "selector.noKnowledgeFound",
										)}
										search={search}
										onClearSearch={() => setSearch("")}
									/>
								)}
						</div>
					) : (
						<>
							{selectedItems.length > 0 && (
								<fieldset
									aria-label={t("selector.added")}
									className="flex flex-col gap-2 p-1"
								>
									<Muted className="block px-3 py-2 text-xs">
										{t("selector.added")}
									</Muted>
									{selectedItems.map((item) =>
										renderItem(item, true),
									)}
								</fieldset>
							)}
							<fieldset
								aria-label={t("selector.available")}
								className="flex flex-col gap-2 p-1"
							>
								<Muted className="block px-3 py-2 text-xs">
									{t("selector.available")}
								</Muted>
								{available.map((item) =>
									renderItem(item, false),
								)}
								{isLoading && (
									<div className="flex justify-center p-4">
										<Spinner />
									</div>
								)}
								{!isLoading &&
									!hasError &&
									available.length === 0 && (
										<Muted className="block p-3">
											{t(
												type === "TOOLBOX"
													? "selector.noToolboxesFound"
													: "selector.noKnowledgeFound",
											)}
										</Muted>
									)}
							</fieldset>
						</>
					)}
				</ScrollArea>
			</div>
		);
	}

	return (
		<div
			className={cn(
				surfaceVariants({ material: "card" }),
				"flex h-full min-h-0 w-full flex-col overflow-hidden rounded-2xl",
				className,
			)}
		>
			<div className="border-border bg-muted flex w-full shrink-0 flex-row gap-2 border-b p-4">
				<div className="flex-1">
					<InputGroup>
						<InputGroupInput
							autoFocus={autoFocus}
							aria-label={t("selector.search")}
							placeholder={t("selector.search")}
							value={search}
							disabled={disabled}
							onChange={(e) => setSearch(e.target.value)}
						/>
						<InputGroupAddon>
							<SearchIcon />
						</InputGroupAddon>
					</InputGroup>
				</div>
				{type === "KNOWLEDGE" && onRequestCreateKnowledge && (
					<Tooltip>
						<TooltipTrigger
							render={
								<span
									className="inline-flex"
									tabIndex={disabled ? 0 : undefined}
								/>
							}
						>
							<Button
								aria-label={t("selector.createKnowledgeSource")}
								variant="outline"
								onClick={(event) => {
									event.preventDefault();
									event.stopPropagation();
									onRequestCreateKnowledge();
								}}
								disabled={disabled}
							>
								<PlusIcon />
							</Button>
						</TooltipTrigger>
						<TooltipContent>
							{disabled
								? "Knowledge sources cannot be added while this selector is disabled"
								: t("selector.createKnowledgeSource")}
						</TooltipContent>
					</Tooltip>
				)}
			</div>

			<ScrollArea className="min-h-0 w-full flex-1" ref={scrollRef}>
				{isLoading && combinedData.length === 0 && (
					<div className="flex h-64 w-full items-center justify-center">
						<Spinner />
					</div>
				)}
				{!isLoading && combinedData.length === 0 && (
					<div className="flex h-64 w-full items-center justify-center">
						<Muted>
							{type === "TOOLBOX"
								? t("selector.noToolboxesFound")
								: t("selector.noKnowledgeFound")}
						</Muted>
					</div>
				)}
				{combinedData.length !== 0 && (
					<>
						<div className="grid grid-cols-1 gap-4 p-4 md:grid-cols-2 lg:grid-cols-3">
							{inaccessibleDeps.map((dep) => {
								const mcp = catalogDependencyToMCP(dep);
								return (
									<MCPCard
										key={dep.catalog_id}
										m={mcp}
										type={type}
										selected={!!selected[dep.catalog_id]}
										onClick={
											disabled
												? undefined
												: () => onSelect(mcp)
										}
										effectivePermission={getDepEffectivePermission(
											dep,
										)}
										missingSubDependencies={
											dep.can_view_dependencies === false
										}
										getPlatformUrl={getPlatformUrl}
									/>
								);
							})}
							{combinedData.map((mcp) => {
								const selectedEntry = selected[mcp.id];
								const fromWorkspace =
									selectedEntry?.fromWorkspace === true;
								return (
									<MCPCard
										key={mcp.id}
										m={mcp}
										type={type}
										onClick={
											disabled
												? undefined
												: () => onSelect(mcp)
										}
										selected={!!selectedEntry}
										effectivePermission={mcp.permission}
										fromWorkspace={fromWorkspace}
										getPlatformUrl={getPlatformUrl}
									/>
								);
							})}
						</div>
						{isLoading && (
							<div className="flex w-full items-center justify-center pb-4">
								<Spinner />
							</div>
						)}
					</>
				)}
			</ScrollArea>
			{values.length > 0 &&
				(() => {
					// Split into agent-inherited (read-only here) and
					// locally-selected (dismissible). The agent batch
					// collapses to a single summary chip — listing each
					// inherited MCP individually is just visual noise
					// since the user can't remove them from this view.
					const localValues = values.filter((v) => !v.fromWorkspace);
					const workspaceValues = values.filter(
						(v) => v.fromWorkspace,
					);
					const workspaceCount = workspaceValues.length;

					const renderChip = (item: MCPConfig) => {
						const TypeIcon = getMcpTypeIcon(item.type);
						return (
							<div
								key={item.id}
								className="border-border bg-card text-card-foreground inline-flex h-7 items-center gap-1.5 rounded-md border px-2 text-xs"
								title={item.name}
							>
								<TypeIcon className="text-muted-foreground size-4 shrink-0" />
								<span className="max-w-40 truncate">
									{item.name}
								</span>
								<button
									type="button"
									aria-label={`Remove ${item.name}`}
									disabled={disabled}
									onClick={() => onSelect(item)}
									className="text-muted-foreground hover:text-foreground -me-0.5 disabled:pointer-events-none disabled:opacity-40"
								>
									<XIcon className="size-4" />
								</button>
							</div>
						);
					};

					const workspaceSummary = workspaceCount > 0 && (
						<Tooltip>
							<TooltipTrigger
								render={
									<div
										key="__workspace_summary"
										className="border-ring/60 bg-card text-foreground inline-flex h-7 items-center gap-1.5 rounded-md border px-2 text-xs"
									/>
								}
							>
								<Bot className="size-4 shrink-0" />
								<span>{workspaceCount} from agent</span>
							</TooltipTrigger>
							<TooltipContent
								side="top"
								align="start"
								className="max-w-64"
							>
								<div className="flex flex-col gap-0.5">
									{workspaceValues.map((v) => (
										<div key={v.id} className="truncate">
											{v.name}
										</div>
									))}
								</div>
							</TooltipContent>
						</Tooltip>
					);

					return isMobile ? (
						<div className="border-border bg-muted flex max-h-20 shrink-0 flex-wrap gap-2 overflow-y-auto border-t p-2">
							{workspaceSummary}
							{localValues.map(renderChip)}
						</div>
					) : (
						<ScrollArea className="border-border bg-muted w-full shrink-0 border-t whitespace-nowrap">
							<ScrollBar orientation="horizontal" />
							<div className="flex gap-2 p-2">
								{workspaceSummary}
								{localValues.map(renderChip)}
							</div>
						</ScrollArea>
					);
				})()}
		</div>
	);
};
