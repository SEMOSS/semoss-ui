import {
	CircleX as Cancel,
	ChevronDown,
	ChevronLeft,
	ChevronRight,
	CircleCheck as CircleCheckIcon,
} from "lucide-react"; // Example icons
import { useCallback, useMemo, useState } from "react";
import { useTranslation } from "@semoss/i18n";
import { Badge } from "@semoss/ui/badge";
import { Button } from "@semoss/ui/button";
import { Card } from "@semoss/ui/card";
import {
	Select,
	SelectContent,
	SelectItem,
	SelectTrigger,
	SelectValue,
} from "@semoss/ui/select";
import { Sheet, SheetContent, SheetTitle } from "@semoss/ui/sheet";
import {
	Table,
	TableBody,
	TableCell,
	TableHead,
	TableHeader,
	TableRow,
} from "@semoss/ui/table";
import { describeLoggedBilledTo } from "../model-usage-limit/usage-limit-labels";
import { isAccessReason } from "./access-reason";
import { AuditLogsDetailDrawer } from "./audit-logs-detail-drawer";
import type { EventData } from "./common";
import { TimeDateFormatter } from "./common";

//table data props
interface AuditLogsDataTableProps {
	logs: EventData[];
	totalCount?: number;
	page: number;
	rowsPerPage: number;
	onPaginationChange: (page: number, rowsPerPage: number) => void;
}
//Row grouping mirrors the timeline: ungrouped, or one collapsible group per
//spanId / requestId. Grouping is client-side over the current page (the same set
//the timeline groups), since filtering + pagination are server-side.
type RowGroupMode = "none" | "span" | "request";
const GROUP_MODE_LABEL_KEYS: Record<RowGroupMode, string> = {
	none: "table.grouping.none",
	span: "table.grouping.span",
	request: "table.grouping.request",
};
const TABLE_COLUMN_COUNT = 17;
//Matches the timeline: success is truthy and not the string "false".
const isSuccess = (status: EventData["status"]) =>
	Boolean(status) && status !== "false";
//truncate text when maxlength is reached
const ellipsed = (text: string | null | undefined, maxLength = 50) => {
	if (!text) return "";
	return text.length > maxLength
		? `${text.substring(0, maxLength - 3)}...`
		: text;
};
//handling table data and work with table related events. Filtering and search are
//performed server-side (see AuditLogFilter + AuditLogsReport); this component only
//renders the current page and drives server-side pagination.
export const AuditLogsDataTable: React.FC<AuditLogsDataTableProps> = ({
	logs = [],
	totalCount = 0,
	page,
	rowsPerPage,
	onPaginationChange,
}) => {
	const { t } = useTranslation("auditlog");
	const [selectedEvent, setSelectedEvent] = useState<EventData | null>(null); //setting event when row clicked, and event will have all the rowdata
	const [drawerOpen, setDrawerOpen] = useState(false); //drawer show or close
	const [groupMode, setGroupMode] = useState<RowGroupMode>("none");
	//Collapsed group keys (default = expanded, so rows stay visible when grouping on).
	const [collapsedGroups, setCollapsedGroups] = useState<Set<string>>(
		() => new Set(),
	);

	//Build the groups for the current page when grouping is on, preserving
	//first-appearance order and rolling up count / latency / tokens / status.
	const groups = useMemo(() => {
		if (groupMode === "none") return null;
		const keyOf = (event: EventData) =>
			groupMode === "request"
				? event.requestId || "-"
				: event.spanId || "-";
		const order: string[] = [];
		const byKey = new Map<string, EventData[]>();
		for (const event of logs) {
			const key = keyOf(event);
			if (!byKey.has(key)) {
				byKey.set(key, []);
				order.push(key);
			}
			byKey.get(key)?.push(event);
		}
		return order.map((key) => {
			const events = byKey.get(key) ?? [];
			return {
				key,
				events,
				totalLatency: events.reduce(
					(sum, e) => sum + (Number(e.latency) || 0),
					0,
				),
				totalTokens: events.reduce(
					(sum, e) => sum + (Number(e.tokens) || 0),
					0,
				),
				hasFailure: events.some((e) => !isSuccess(e.status)),
			};
		});
	}, [logs, groupMode]);

	const toggleGroup = useCallback((key: string) => {
		setCollapsedGroups((prev) => {
			const next = new Set(prev);
			if (next.has(key)) {
				next.delete(key);
			} else {
				next.add(key);
			}
			return next;
		});
	}, []);

	//onclick drawer has to open, it is handled here
	const handleRowClick = useCallback((event: EventData) => {
		setSelectedEvent(event);
		setDrawerOpen(true);
	}, []);
	//handle drawer close by setting timeout
	const handleDrawerClose = useCallback(() => {
		setDrawerOpen(false);
		setTimeout(() => {
			setSelectedEvent(null);
		}, 300);
	}, []);

	//handle rows per page dropdown value
	const handleChangeRowsPerPage = useCallback(
		(value: string) => {
			const newRowsPerPage = parseInt(value, 10);
			onPaginationChange(0, newRowsPerPage);
		},
		[onPaginationChange],
	);

	//A single event row. `indent` left-pads the first cell when shown under a group.
	const renderEventRow = (
		event: EventData,
		index: number,
		indent = false,
	) => (
		<TableRow
			key={`Log-${event.requestId ?? event.endTime}-${index}`}
			className="hover:bg-accent/60 cursor-pointer"
			onClick={() => handleRowClick(event)}
		>
			<TableCell className={indent ? "pl-8" : undefined}>
				<span title={event.userId} className="text-sm">
					{ellipsed(event.userName || event.userId, 23)}
				</span>
			</TableCell>
			<TableCell>
				<span title={event.sessionId} className="text-sm">
					{ellipsed(event.sessionId, 23)}
				</span>
			</TableCell>
			<TableCell>
				<span title={event.request} className="text-sm">
					{ellipsed(event.request)}
				</span>
			</TableCell>
			<TableCell>
				<span title={event.response} className="text-sm">
					{ellipsed(event.response)}
				</span>
			</TableCell>
			<TableCell>
				<span title={event.methodName} className="text-sm">
					{event.methodName}
				</span>
			</TableCell>
			<TableCell>
				<span className="text-sm">{event.engineType}</span>
			</TableCell>
			<TableCell>
				<span className="text-sm">{event.engineName}</span>
			</TableCell>
			<TableCell>
				<span className="text-sm">
					{describeLoggedBilledTo(
						event.billedSourceType,
						event.billedSubjectId,
						event.billedSubjectType,
					) ?? "-"}
				</span>
			</TableCell>
			<TableCell>
				<span className="text-sm">
					{isAccessReason(event.accessReason)
						? t(`accessReasons.${event.accessReason}`)
						: "-"}
				</span>
			</TableCell>
			<TableCell>
				<span className="text-sm">{event.latency}ms</span>
			</TableCell>
			<TableCell>
				<span className="text-sm">{event.tokens}</span>
			</TableCell>
			<TableCell>
				<span className="text-sm">{event.promptTokens}</span>
			</TableCell>
			<TableCell>
				<span className="text-sm">{event.responseTokens}</span>
			</TableCell>
			<TableCell>
				<span className="text-sm">{event.cacheReadTokens}</span>
			</TableCell>
			<TableCell>
				<span className="text-sm">{event.cacheCreationTokens}</span>
			</TableCell>
			<TableCell>
				<span className="text-xs">{`${TimeDateFormatter(event.startTime).time} - ${TimeDateFormatter(event.endTime).time}`}</span>
			</TableCell>
			<TableCell>
				{event.guardrailAction ? (
					<Badge
						variant={
							event.guardrailAction === "BLOCK" ||
							event.guardrailAction === "TIMEOUT"
								? "destructive"
								: "secondary"
						}
					>
						{t(`table.guardrailActions.${event.guardrailAction}`, {
							defaultValue: event.guardrailAction,
						})}
					</Badge>
				) : (
					<span className="text-muted-foreground text-sm">-</span>
				)}
			</TableCell>
			<TableCell className="text-center">
				{isSuccess(event.status) ? (
					<CircleCheckIcon className="text-success inline-block h-4 w-4" />
				) : (
					<Cancel className="text-destructive inline-block h-4 w-4" />
				)}
			</TableCell>
		</TableRow>
	);

	const totalPages = Math.max(1, Math.ceil(totalCount / rowsPerPage));
	const firstRow = totalCount === 0 ? 0 : page * rowsPerPage + 1;
	const lastRow = Math.min((page + 1) * rowsPerPage, totalCount);

	// Empty State
	if (!logs || logs.length === 0) {
		return (
			<Card className="mt-4 gap-0 rounded-2xl py-0">
				<div className="flex items-center justify-between p-4">
					<span className="text-lg font-medium">
						{t("table.title")}
					</span>
				</div>
				<div className="flex items-center justify-center border-b p-4">
					<span className="text-muted-foreground">
						{t("common.noLogs")}
					</span>
				</div>
			</Card>
		);
	}

	return (
		<>
			<Card className="mt-4 gap-0 rounded-2xl py-0">
				<div className="flex items-center justify-between p-4">
					<span className="text-lg font-medium">
						{t("table.title")}
					</span>
					<Select
						items={(
							Object.keys(GROUP_MODE_LABEL_KEYS) as RowGroupMode[]
						).map((mode) => ({
							value: mode,
							label: t(GROUP_MODE_LABEL_KEYS[mode]),
						}))}
						value={groupMode}
						onValueChange={(value) =>
							setGroupMode(value as RowGroupMode)
						}
					>
						<SelectTrigger className="h-8 w-[160px] text-sm">
							<SelectValue />
						</SelectTrigger>
						<SelectContent>
							{(
								Object.keys(
									GROUP_MODE_LABEL_KEYS,
								) as RowGroupMode[]
							).map((mode) => (
								<SelectItem key={mode} value={mode}>
									{t(GROUP_MODE_LABEL_KEYS[mode])}
								</SelectItem>
							))}
						</SelectContent>
					</Select>
				</div>
				<div className="border-b p-4">
					<Table>
						<TableHeader>
							<TableRow className="bg-accent/50">
								<TableHead>
									<span className="text-foreground text-sm leading-6 font-medium tracking-normal">
										{t("table.columns.user")}
									</span>
								</TableHead>
								<TableHead>
									<span className="text-foreground text-sm leading-6 font-medium tracking-normal">
										{t("table.columns.sessionId")}
									</span>
								</TableHead>
								<TableHead>
									<span className="text-foreground text-sm leading-6 font-medium tracking-normal">
										{t("table.columns.request")}
									</span>
								</TableHead>
								<TableHead>
									<span className="text-foreground text-sm leading-6 font-medium tracking-normal">
										{t("table.columns.response")}
									</span>
								</TableHead>
								<TableHead>
									<span className="text-foreground text-sm leading-6 font-medium tracking-normal">
										{t("table.columns.method")}
									</span>
								</TableHead>
								<TableHead>
									<span className="text-foreground text-sm leading-6 font-medium tracking-normal">
										{t("table.columns.engineType")}
									</span>
								</TableHead>
								<TableHead>
									<span className="text-foreground text-sm leading-6 font-medium tracking-normal">
										{t("table.columns.engineName")}
									</span>
								</TableHead>
								<TableHead>
									<span className="text-foreground text-sm leading-6 font-medium tracking-normal">
										{t("table.columns.billedTo")}
									</span>
								</TableHead>
								<TableHead>
									<span className="text-foreground text-sm leading-6 font-medium tracking-normal">
										{t("table.columns.access")}
									</span>
								</TableHead>
								<TableHead>
									<span className="text-foreground text-sm leading-6 font-medium tracking-normal">
										{t("table.columns.latency")}
									</span>
								</TableHead>
								<TableHead>
									<span className="text-foreground text-sm leading-6 font-medium tracking-normal">
										{t("table.columns.tokens")}
									</span>
								</TableHead>
								<TableHead>
									<span className="text-foreground text-sm leading-6 font-medium tracking-normal">
										{t("table.columns.promptTokens")}
									</span>
								</TableHead>
								<TableHead>
									<span className="text-foreground text-sm leading-6 font-medium tracking-normal">
										{t("table.columns.responseTokens")}
									</span>
								</TableHead>
								<TableHead>
									<span className="text-foreground text-sm leading-6 font-medium tracking-normal">
										{t("table.columns.cacheRead")}
									</span>
								</TableHead>
								<TableHead>
									<span className="text-foreground text-sm leading-6 font-medium tracking-normal">
										{t("table.columns.cacheWrite")}
									</span>
								</TableHead>
								<TableHead>
									<span className="text-foreground text-sm leading-6 font-medium tracking-normal">
										{t("table.columns.timestamp")}
									</span>
								</TableHead>
								<TableHead>
									<span className="text-foreground text-sm leading-6 font-medium tracking-normal">
										{t("table.columns.guardrailAction", {
											defaultValue: "Guardrail",
										})}
									</span>
								</TableHead>
								<TableHead>
									<span className="text-foreground text-sm leading-6 font-medium tracking-normal">
										{t("table.columns.status")}
									</span>
								</TableHead>
							</TableRow>
						</TableHeader>
						<TableBody>
							{groups
								? groups.flatMap((group) => {
										const collapsed = collapsedGroups.has(
											group.key,
										);
										const rows = [
											<TableRow
												key={`group-${group.key}`}
												className="bg-accent/45 hover:bg-accent/65 cursor-pointer"
												onClick={() =>
													toggleGroup(group.key)
												}
											>
												<TableCell
													colSpan={TABLE_COLUMN_COUNT}
												>
													<div className="flex items-center gap-2">
														{collapsed ? (
															<ChevronRight className="text-muted-foreground h-4 w-4 shrink-0 rtl:-scale-x-100" />
														) : (
															<ChevronDown className="text-muted-foreground h-4 w-4 shrink-0" />
														)}
														<span className="text-foreground text-sm font-medium">
															{groupMode ===
															"request"
																? t(
																		"table.groupRequest",
																	)
																: t(
																		"table.groupSpan",
																	)}
														</span>
														<span
															title={group.key}
															className="text-foreground/80 font-mono text-sm"
														>
															{ellipsed(
																group.key,
																32,
															)}
														</span>
														<span className="text-muted-foreground ml-2 text-xs">
															{t("table.event", {
																count: group
																	.events
																	.length,
															})}{" "}
															·{" "}
															{t(
																"table.groupMeta",
																{
																	latency:
																		group.totalLatency,
																	tokens: group.totalTokens,
																},
															)}
														</span>
														{group.hasFailure ? (
															<Cancel className="text-destructive h-4 w-4 shrink-0" />
														) : (
															<CircleCheckIcon className="text-success h-4 w-4 shrink-0" />
														)}
													</div>
												</TableCell>
											</TableRow>,
										];
										if (!collapsed) {
											group.events.forEach(
												(event, index) => {
													rows.push(
														renderEventRow(
															event,
															index,
															true,
														),
													);
												},
											);
										}
										return rows;
									})
								: logs.map((event, index) =>
										renderEventRow(event, index),
									)}
						</TableBody>
					</Table>
				</div>
				{/* Server-side pagination */}
				<div className="border-border flex items-center gap-2 justify-self-end border-t p-2">
					<label
						htmlFor="rows-per-page"
						className="text-foreground/80 text-sm font-medium"
					>
						{t("table.rowsPerPage")}
					</label>
					<Select
						items={["50", "100", "200", "500"].map((opt) => ({
							value: opt,
							label: opt,
						}))}
						value={rowsPerPage.toString()}
						onValueChange={(value) => {
							if (value !== null) handleChangeRowsPerPage(value);
						}}
					>
						<SelectTrigger
							id={"rows-per-page"}
							className="w-[80px] border-transparent text-sm"
						>
							<SelectValue />
						</SelectTrigger>
						<SelectContent>
							{["50", "100", "200", "500"].map((opt) => (
								<SelectItem key={opt} value={opt}>
									{opt}
								</SelectItem>
							))}
						</SelectContent>
					</Select>
					<span className="mx-2 text-sm">
						{t("table.pageRange", {
							first: firstRow,
							last: lastRow,
							total: totalCount,
						})}
					</span>
					<Button
						variant="ghost"
						disabled={page === 0}
						onClick={() =>
							onPaginationChange(page - 1, rowsPerPage)
						}
					>
						<ChevronLeft className="rtl:-scale-x-100" />
					</Button>
					<Button
						variant="ghost"
						disabled={page + 1 >= totalPages}
						onClick={() =>
							onPaginationChange(page + 1, rowsPerPage)
						}
					>
						<ChevronRight className="rtl:-scale-x-100" />
					</Button>
				</div>
			</Card>

			<div className="border-border bg-muted flex items-center justify-between border-b px-4 py-2">
				<span className="text-muted-foreground text-sm">
					{t("table.showingResults", {
						shown: logs.length,
						total: totalCount,
					})}
				</span>
			</div>
			{/** sheet open/close when user clicks on the row in auditlog table */}
			<Sheet open={drawerOpen} onOpenChange={setDrawerOpen}>
				<SheetContent
					aria-describedby={undefined}
					side="right"
					className="w-full min-w-0 sm:max-w-xl"
				>
					<SheetTitle className="sr-only">
						{t("detail.title")}
					</SheetTitle>
					<AuditLogsDetailDrawer
						logDetails={selectedEvent}
						handleDrawerClose={handleDrawerClose}
					/>
				</SheetContent>
			</Sheet>
		</>
	);
};
