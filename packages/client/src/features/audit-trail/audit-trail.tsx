import {
	ChevronLeft,
	ChevronRight,
	Download,
	RefreshCw,
	Search,
} from "lucide-react";
import { useMemo, useState } from "react";
import { RelativeTime } from "@semoss/shared";
import { Alert, AlertDescription, AlertTitle } from "@semoss/ui/alert";
import { Button } from "@semoss/ui/button";
import { Collapsible, CollapsibleContent } from "@semoss/ui/collapsible";
import {
	InputGroup,
	InputGroupAddon,
	InputGroupInput,
} from "@semoss/ui/input-group";
import { Skeleton } from "@semoss/ui/skeleton";
import { Spinner } from "@semoss/ui/spinner";
import {
	Table,
	TableBody,
	TableCaption,
	TableCell,
	TableHead,
	TableHeader,
	TableRow,
} from "@semoss/ui/table";
import { toast } from "@semoss/ui/toast";
import { Tooltip, TooltipContent, TooltipTrigger } from "@semoss/ui/tooltip";
import { H4, P } from "@semoss/ui/typography";
import { downloadBlob } from "@semoss/utility/browser";
import {
	AUDIT_EXPORT_LIMIT,
	AUDIT_PAGE_SIZE,
	type AuditEvent,
	type AuditTrailFilters,
	EMPTY_AUDIT_FILTERS,
	exportAuditEvents,
	toAuditCsv,
} from "@/api/audit-trail";
import { AuditEventDetails } from "./audit-event-details";
import { AuditEventSummary } from "./audit-event-summary";
import { AuditFilterToggle } from "./audit-filter-toggle";
import { AuditIdentity } from "./audit-identity";
import { auditText, isSelfAction } from "./audit-labels";
import { AuditSeverityBadge } from "./audit-severity-badge";
import { AuditStatusBadge } from "./audit-status-badge";
import { AuditTarget } from "./audit-target";
import { AuditTrailFilterForm } from "./audit-trail-filter-form";
import { useAuditTrail } from "./use-audit-trail";

/** The table's columns, in order; Details holds each event's details button */
const COLUMNS = [
	"Time",
	"Event",
	"Actor",
	"Resource",
	"Affected user",
	"Status",
	"Severity",
	"Details",
] as const;

/** Browse, filter, and export the security and administrative audit trail. */
export const AuditTrail = () => {
	const [filtersOpen, setFiltersOpen] = useState(false);
	const [query, setQuery] = useState<{
		filters: AuditTrailFilters;
		page: number;
		snapshot?: string;
	}>({
		filters: EMPTY_AUDIT_FILTERS,
		page: 0,
	});
	const [isExporting, setIsExporting] = useState(false);
	const { events, hasNextPage, isLoading, error, refresh, snapshot } =
		useAuditTrail(query.filters, query.page, query.snapshot);
	const handleRefresh = () => {
		setQuery({ filters: query.filters, page: 0 });
		if (query.page === 0 && query.snapshot === undefined) refresh();
	};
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
	const hasFilters = Object.values(query.filters).some(Boolean);
	const activeFilterCount = Object.values(query.filters).filter(
		Boolean,
	).length;
	const handleApply = (filters: AuditTrailFilters) => {
		setQuery({ filters, page: 0 });
	};
	const handleExport = async () => {
		setIsExporting(true);
		try {
			const exported = await exportAuditEvents(
				query.filters,
				snapshot ?? query.snapshot,
			);
			if (exported.length === 0) {
				toast.add({
					type: "error",
					title: "There are no audit events to export.",
				});
				return;
			}
			downloadBlob(
				new Blob([toAuditCsv(exported)], {
					type: "text/csv;charset=utf-8;",
				}),
				`audit-trail-${new Date().toISOString().slice(0, 10)}.csv`,
			);
			toast.add({
				type: "success",
				title:
					exported.length >= AUDIT_EXPORT_LIMIT
						? `Exported the newest ${AUDIT_EXPORT_LIMIT} matching events. Narrow the filters to export older events.`
						: `Exported ${exported.length} audit ${exported.length === 1 ? "event" : "events"}.`,
			});
		} catch (cause: unknown) {
			toast.add({
				type: "error",
				title:
					cause instanceof Error
						? cause.message
						: "The audit events could not be exported.",
			});
		} finally {
			setIsExporting(false);
		}
	};
	return (
		// the same card frame and header row as the Members table
		<div className="bg-card border-edge flex w-full min-w-0 flex-col overflow-hidden rounded-3xl border shadow-xs">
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
										aria-label="Export CSV"
										disabled={
											isLoading ||
											isExporting ||
											Boolean(error)
										}
										onClick={handleExport}
									/>
								}
							>
								{isExporting ? (
									<Spinner />
								) : (
									<Download
										className="size-4"
										aria-hidden="true"
									/>
								)}
							</TooltipTrigger>
							<TooltipContent>
								{isExporting ? "Exporting..." : "Export CSV"}
							</TooltipContent>
						</Tooltip>
						<Tooltip>
							<TooltipTrigger
								render={
									<Button
										type="button"
										variant="outline"
										size="icon"
										aria-label="Refresh"
										disabled={isLoading}
										onClick={handleRefresh}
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
						<AuditTrailFilterForm onApply={handleApply} />
					</div>
				</CollapsibleContent>
			</Collapsible>
			{error ? (
				<Alert variant="destructive" className="m-6 w-auto">
					<AlertTitle>Unable to load the audit trail</AlertTitle>
					<AlertDescription>
						<P className="text-sm break-words">{error}</P>
						<Button
							type="button"
							variant="outline"
							onClick={handleRefresh}
						>
							Retry
						</Button>
					</AlertDescription>
				</Alert>
			) : isLoading ? (
				<div
					className="flex min-h-60 flex-col gap-4"
					aria-hidden="true"
				>
					{[0, 1, 2, 3, 4].map((row) => (
						<Skeleton key={row} className="h-10 w-full" />
					))}
				</div>
			) : visibleEvents.length === 0 ? (
				<div className="flex min-h-60 flex-col items-center justify-center gap-2 p-6 text-center">
					<H4 className="text-base font-medium">
						{search.trim() !== ""
							? "No events on this page match"
							: hasFilters
								? "No matching audit events"
								: query.page > 0
									? "No more audit events"
									: "No audit events yet"}
					</H4>
					<P className="text-muted-foreground max-w-prose text-sm">
						{search.trim() !== ""
							? "Clear the search, or move to another page, to see more events."
							: hasFilters
								? "Change or clear the filters to see more events."
								: "Recorded sign-ins, permissions, and resource changes will appear here."}
					</P>
				</div>
			) : (
				<section
					className="focus-visible:outline-ring min-w-0 overflow-x-auto focus-visible:outline-2"
					aria-label="Audit events"
					// biome-ignore lint/a11y/noNoninteractiveTabindex: keyboard users need to scroll the bounded results table.
					tabIndex={0}
				>
					<Table className="min-w-max [&_tr>*:first-child]:ps-6 [&_tr>*:last-child]:pe-6">
						<TableCaption className="sr-only">
							Security and administrative audit events, newest
							first. Times show as relative labels; the full local
							time is in each tooltip, and an event's details show
							UTC.
						</TableCaption>
						<TableHeader>
							<TableRow>
								{COLUMNS.map((label) => (
									<TableHead
										key={label}
										scope="col"
										className={
											label === "Details"
												? "w-16 text-center"
												: undefined
										}
									>
										{label}
									</TableHead>
								))}
							</TableRow>
						</TableHeader>
						<TableBody>
							{visibleEvents.map((event: AuditEvent) => (
								<TableRow key={String(event.EVENT_ID)}>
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
											isAdmin={
												event.ACTOR_IS_ADMIN === true
											}
										/>
									</TableCell>
									<TableCell className="max-w-64">
										<AuditTarget event={event} />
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
										<AuditEventDetails event={event} />
									</TableCell>
								</TableRow>
							))}
						</TableBody>
					</Table>
				</section>
			)}
			<footer className="border-edge flex flex-col gap-3 border-t px-6 py-3 sm:flex-row sm:items-center sm:justify-between">
				<output>
					<P className="text-muted-foreground text-sm">
						{isLoading
							? "Loading audit events..."
							: error
								? "Audit events unavailable"
								: events.length === 0
									? "0 events"
									: `Showing ${query.page * AUDIT_PAGE_SIZE + 1}-${query.page * AUDIT_PAGE_SIZE + events.length} events`}
					</P>
				</output>
				<nav
					aria-label="Audit events pagination"
					className="flex flex-wrap items-center gap-2"
				>
					<span className="text-muted-foreground text-sm">
						{AUDIT_PAGE_SIZE} per page
					</span>
					<Button
						type="button"
						variant="outline"
						size="icon"
						aria-label="Previous"
						title="Previous page"
						disabled={isLoading || query.page === 0}
						onClick={() =>
							setQuery((previous) => ({
								...previous,
								page: previous.page - 1,
								snapshot: snapshot ?? previous.snapshot,
							}))
						}
					>
						<ChevronLeft aria-hidden="true" className="size-4" />
					</Button>
					<span className="min-w-16 text-center text-sm">
						Page {query.page + 1}
					</span>
					<Button
						type="button"
						variant="outline"
						size="icon"
						aria-label="Next"
						title="Next page"
						disabled={isLoading || Boolean(error) || !hasNextPage}
						onClick={() =>
							setQuery((previous) => ({
								...previous,
								page: previous.page + 1,
								snapshot: snapshot ?? previous.snapshot,
							}))
						}
					>
						<ChevronRight aria-hidden="true" className="size-4" />
					</Button>
				</nav>
			</footer>
		</div>
	);
};
