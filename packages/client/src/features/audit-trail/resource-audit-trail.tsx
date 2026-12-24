import {
	ArrowDown,
	ArrowUp,
	ArrowUpDown,
	ChevronLeft,
	ChevronRight,
	RefreshCw,
	Search,
} from "lucide-react";
import { useMemo, useState } from "react";
import { RelativeTime } from "@semoss/shared";
import { Alert, AlertDescription } from "@semoss/ui/alert";
import { Button } from "@semoss/ui/button";
import { Collapsible, CollapsibleContent } from "@semoss/ui/collapsible";
import {
	InputGroup,
	InputGroupAddon,
	InputGroupInput,
} from "@semoss/ui/input-group";
import {
	Select,
	SelectContent,
	SelectItem,
	SelectTrigger,
	SelectValue,
} from "@semoss/ui/select";
import {
	Table,
	TableBody,
	TableCell,
	TableHead,
	TableHeader,
	TableRow,
} from "@semoss/ui/table";
import { Tooltip, TooltipContent, TooltipTrigger } from "@semoss/ui/tooltip";
import { H4, P } from "@semoss/ui/typography";
import { EMPTY_AUDIT_FILTERS } from "@/api/audit-trail";
import type {
	AuditDirection,
	AuditScope,
	AuditSort,
} from "@/api/resource-audit-trail";
import { AuditEventDetails } from "./audit-event-details";
import { AuditEventSummary } from "./audit-event-summary";
import { AuditFilterToggle } from "./audit-filter-toggle";
import { AuditIdentity } from "./audit-identity";
import { auditText, isSelfAction } from "./audit-labels";
import { AuditSeverityBadge } from "./audit-severity-badge";
import { AuditStatusBadge } from "./audit-status-badge";
import { AuditTrailFilterForm } from "./audit-trail-filter-form";
import { useResourceAuditTrail } from "./use-resource-audit-trail";

const columns: { label: string; sort?: AuditSort }[] = [
	{ label: "Time", sort: "EVENT_TIME" },
	{ label: "Event", sort: "EVENT_TYPE" },
	{ label: "Actor", sort: "ACTOR_USER_NAME" },
	{ label: "Affected user" },
	{ label: "Status", sort: "STATUS" },
	{ label: "Severity", sort: "SEVERITY" },
	{ label: "Details" },
];

interface ResourceAuditTrailProps {
	/** Whether the resource is an engine or a project */
	scope: AuditScope;
	/** The engine's or project's id */
	resourceId: string;
}

/** Owner-only resource history; access is checked again by the backend on every read. */
export function ResourceAuditTrail({
	scope,
	resourceId,
}: ResourceAuditTrailProps) {
	const [filtersOpen, setFiltersOpen] = useState(false);
	const [query, setQuery] = useState({
		filters: EMPTY_AUDIT_FILTERS,
		page: 0,
		pageSize: 25,
		sort: "EVENT_TIME" as AuditSort,
		direction: "DESC" as AuditDirection,
	});
	const { events, hasNextPage, isLoading, error, refresh } =
		useResourceAuditTrail(
			scope,
			resourceId,
			query.filters,
			query.page,
			query.pageSize,
			query.sort,
			query.direction,
		);
	const handleSort = (sort: AuditSort) =>
		setQuery((previous) => ({
			...previous,
			page: 0,
			sort,
			direction:
				previous.sort === sort && previous.direction === "DESC"
					? "ASC"
					: "DESC",
		}));
	const activeFilterCount = Object.values(query.filters).filter(
		Boolean,
	).length;
	const [search, setSearch] = useState("");
	// the audit API filters by field, not by free text, so the search narrows the page in view
	const visibleEvents = useMemo(() => {
		const needle = search.trim().toLowerCase();
		if (needle === "") return events;
		return events.filter((event) =>
			Object.values(event).some(
				(value) =>
					(typeof value === "string" || typeof value === "number") &&
					String(value).toLowerCase().includes(needle),
			),
		);
	}, [events, search]);
	return (
		<section
			aria-label="Resource audit trail"
			// the same card frame and header row as the Members table
			className="bg-card border-edge flex w-full min-w-0 flex-col overflow-hidden rounded-3xl border shadow-xs"
		>
			<Collapsible open={filtersOpen} onOpenChange={setFiltersOpen}>
				<div
					role="toolbar"
					aria-label="Audit table controls"
					className="border-edge flex flex-wrap items-center justify-between gap-2 border-b px-6 py-3"
				>
					<H4>Audit Events</H4>
					<div className="flex flex-wrap items-center gap-2">
						<InputGroup className="h-8 w-64">
							<InputGroupInput
								aria-label="Search this page"
								placeholder="Search this page"
								value={search}
								onChange={(e) => setSearch(e.target.value)}
							/>
							<InputGroupAddon>
								<Search />
							</InputGroupAddon>
						</InputGroup>
						<AuditFilterToggle
							open={filtersOpen}
							activeFilterCount={activeFilterCount}
						/>
						<Tooltip>
							<TooltipTrigger
								render={
									<Button
										type="button"
										variant="outline"
										size="icon"
										aria-label="Refresh audit trail"
										disabled={isLoading}
										onClick={refresh}
									/>
								}
							>
								<RefreshCw
									className="size-4"
									aria-hidden="true"
								/>
							</TooltipTrigger>
							<TooltipContent>Refresh</TooltipContent>
						</Tooltip>
					</div>
				</div>
				<CollapsibleContent keepMounted>
					<div className="border-edge border-b px-6 py-4">
						<AuditTrailFilterForm
							resourceScoped
							onApply={(filters) =>
								setQuery((previous) => ({
									...previous,
									filters,
									page: 0,
								}))
							}
						/>
					</div>
				</CollapsibleContent>
			</Collapsible>
			{error ? (
				<Alert variant="destructive" className="m-6 w-auto">
					<AlertDescription>{error}</AlertDescription>
				</Alert>
			) : (
				<section
					className="focus-visible:outline-ring min-w-0 overflow-x-auto focus-visible:outline-2"
					aria-label="Audit events"
					// biome-ignore lint/a11y/noNoninteractiveTabindex: Keyboard users need to scroll this bounded table region.
					tabIndex={0}
					aria-busy={isLoading}
				>
					<Table className="min-w-max [&_tr>*:first-child]:ps-6 [&_tr>*:last-child]:pe-6">
						<TableHeader>
							<TableRow>
								{columns.map((column) => (
									<TableHead
										key={column.label}
										className={
											column.label === "Details"
												? "w-16 text-center"
												: undefined
										}
										aria-sort={
											column.sort
												? query.sort === column.sort
													? query.direction === "DESC"
														? "descending"
														: "ascending"
													: "none"
												: undefined
										}
									>
										{column.sort ? (
											<Button
												size="xs"
												variant="ghost"
												// the label lines up with the cells under it, and
												// the first button's focus ring stays inside the table
												className="-ms-1 ps-1"
												disabled={isLoading}
												onClick={() =>
													column.sort &&
													handleSort(column.sort)
												}
											>
												{column.label}
												{query.sort === column.sort ? (
													query.direction ===
													"DESC" ? (
														<ArrowDown aria-hidden="true" />
													) : (
														<ArrowUp aria-hidden="true" />
													)
												) : (
													<ArrowUpDown aria-hidden="true" />
												)}
											</Button>
										) : (
											column.label
										)}
									</TableHead>
								))}
							</TableRow>
						</TableHeader>
						<TableBody>
							{visibleEvents.map((event) => (
								<TableRow key={event.EVENT_ID}>
									<TableCell>
										<RelativeTime
											value={
												event.EVENT_TIME as
													| string
													| number
													| null
											}
										/>
									</TableCell>
									<TableCell className="max-w-56">
										<AuditEventSummary event={event} />
									</TableCell>
									<TableCell className="max-w-64">
										<AuditIdentity
											id={auditText(event.ACTOR_USER_ID)}
											type={auditText(
												event.ACTOR_USER_TYPE,
											)}
											name={auditText(
												event.ACTOR_USER_NAME,
											)}
										/>
									</TableCell>
									<TableCell className="max-w-64">
										{/* the actor acting on themselves is not repeated; the details dialog still names them */}
										{isSelfAction(event) ? (
											<span className="text-muted-foreground text-sm">
												-
											</span>
										) : (
											<AuditIdentity
												id={auditText(
													event.SUBJECT_USER_ID,
												)}
												type={auditText(
													event.SUBJECT_USER_TYPE,
												)}
												name={auditText(
													event.SUBJECT_USER_NAME,
												)}
												emptyLabel="-"
											/>
										)}
									</TableCell>
									<TableCell>
										<AuditStatusBadge
											status={event.STATUS}
										/>
									</TableCell>
									<TableCell>
										<AuditSeverityBadge
											severity={event.SEVERITY}
										/>
									</TableCell>
									<TableCell className="text-center">
										<AuditEventDetails
											event={event}
											resourceScoped
										/>
									</TableCell>
								</TableRow>
							))}
							{visibleEvents.length === 0 && (
								<TableRow>
									<TableCell
										colSpan={7}
										className="text-muted-foreground h-32 text-center"
									>
										{isLoading
											? "Loading audit events..."
											: search.trim() !== ""
												? "No events on this page match."
												: "No audit events match these filters."}
									</TableCell>
								</TableRow>
							)}
						</TableBody>
					</Table>
				</section>
			)}
			<footer className="border-edge flex flex-col gap-3 border-t px-6 py-3 sm:flex-row sm:items-center sm:justify-between">
				<P aria-live="polite" className="text-muted-foreground text-sm">
					{isLoading
						? "Loading audit events..."
						: error
							? "Audit events unavailable"
							: events.length === 0
								? "0 events"
								: `Showing ${query.page * query.pageSize + 1}-${query.page * query.pageSize + events.length} events`}
				</P>
				<nav
					aria-label="Audit table pagination"
					className="flex flex-wrap items-center gap-2"
				>
					<Select
						value={String(query.pageSize)}
						items={[25, 50, 100].map((size) => ({
							value: String(size),
							label: `${size} per page`,
						}))}
						onValueChange={(value) =>
							setQuery((previous) => ({
								...previous,
								page: 0,
								pageSize: Number(value),
							}))
						}
						disabled={isLoading}
					>
						<SelectTrigger
							className="w-40"
							aria-label="Events per page"
						>
							<SelectValue />
						</SelectTrigger>
						<SelectContent>
							{[25, 50, 100].map((size) => (
								<SelectItem key={size} value={String(size)}>
									{size} per page
								</SelectItem>
							))}
						</SelectContent>
					</Select>
					<Button
						variant="outline"
						size="icon"
						title="Previous page"
						aria-label="Previous page"
						disabled={isLoading || query.page === 0}
						onClick={() =>
							setQuery((previous) => ({
								...previous,
								page: previous.page - 1,
							}))
						}
					>
						<ChevronLeft aria-hidden="true" className="size-4" />
					</Button>
					<span className="min-w-16 text-center text-sm">
						Page {query.page + 1}
					</span>
					<Button
						variant="outline"
						size="icon"
						title="Next page"
						aria-label="Next page"
						disabled={
							isLoading ||
							!!error ||
							!hasNextPage ||
							query.page >= 1000
						}
						onClick={() =>
							setQuery((previous) => ({
								...previous,
								page: previous.page + 1,
							}))
						}
					>
						<ChevronRight aria-hidden="true" className="size-4" />
					</Button>
				</nav>
			</footer>
		</section>
	);
}
