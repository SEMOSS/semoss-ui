import { Download, RefreshCw, ScrollTextIcon } from "lucide-react";
import { observer } from "mobx-react-lite";
import { useRef, useState } from "react";
import { useTranslation } from "@semoss/i18n";
import { download } from "@semoss/sdk";
import {
	AuditLogFilter,
	type AuditLogFilterValue,
	type AuditLogScope,
	AuditLogsDataTable,
	AuditLogsSummary,
	AuditLogsTimeline,
	buildAuditLogReportPixel,
	buildExportAuditLogReportPixel,
	type EventData,
	filterValueToReportParams,
	hasScope,
} from "@semoss/shared";
import { Button } from "@semoss/ui/button";
import {
	DropdownMenu,
	DropdownMenuContent,
	DropdownMenuItem,
	DropdownMenuTrigger,
} from "@semoss/ui/dropdown-menu";
import { Skeleton } from "@semoss/ui/skeleton";
import { toast } from "@semoss/ui/toast";
import type { WorkbenchPanelConfig } from "@semoss/workbench";
import { useRoom } from "@/contexts";

/**
 * The audit logs dashboard scoped to the current room, shown in the room's
 * right-hand side panel. Reuses the shared audit components and the shared pixel
 * builders, run through the room's insight. The scope is locked to the room's id
 * (no engine/project pickers), so it can't be changed from this view.
 */
const RoomAuditLogPanel = observer(() => {
	const { t } = useTranslation("room");
	const room = useRoom();
	const roomId = room.roomId;
	const insightId = room.insightId;
	const scope: AuditLogScope = { roomId };

	const [logs, setLogs] = useState<EventData[]>([]);
	const [page, setPage] = useState(0);
	const [rowsPerPage, setRowsPerPage] = useState(50);
	const [totalCount, setTotalCount] = useState(0);
	const [loading, setLoading] = useState(false);
	const filteredData = useRef<AuditLogFilterValue>({
		scope,
		dateRangeType: "DAY",
		dateRangeValue: 1,
		customDateRange: { from: null, to: null },
		methodNames: [],
		engineTypes: [],
		accessReasons: [],
		filterUserId: "",
		filterUserType: "",
		roomId: "",
		searchTerm: "",
	});

	const fetchLogs = async (limit: number, offset: number) => {
		const filterValue = filteredData.current;
		if (!hasScope(filterValue.scope) || !insightId) {
			setLogs([]);
			setTotalCount(0);
			setLoading(false);
			return;
		}
		setLoading(true);
		try {
			//Room scope only — no date filter values are sent.
			const params = filterValueToReportParams(filterValue, {
				includeDate: false,
			});
			const response = await room.runRoomPixel<
				[{ logs?: EventData[]; totalCount?: number }]
			>(buildAuditLogReportPixel(params, limit, offset), false);
			const { operationType, output } = response.pixelReturn[0];
			if (operationType.indexOf("ERROR") > -1)
				throw new Error(`API Error: ${output}`);
			const responseData = output as {
				logs?: EventData[];
				totalCount?: number;
			};
			setLogs(responseData?.logs ?? []);
			setTotalCount(responseData?.totalCount ?? 0);
		} catch (error) {
			setLogs([]);
			setTotalCount(0);
			toast.add({
				type: "error",
				title: `Error fetching logs: ${error}`,
			});
			console.error("Error fetching room logs:", error);
		} finally {
			setLoading(false);
		}
	};

	const handleExport = async (pdf: boolean) => {
		const filterValue = filteredData.current;
		if (!hasScope(filterValue.scope) || !insightId) return;
		try {
			const params = filterValueToReportParams(filterValue, {
				includeDate: false,
			});
			const exportLimit = totalCount > 0 ? totalCount : rowsPerPage;
			const response = await room.runRoomPixel<[string]>(
				buildExportAuditLogReportPixel(params, exportLimit, 0, pdf),
				false,
			);
			const { operationType, output } = response.pixelReturn[0];
			if (operationType.indexOf("ERROR") > -1)
				throw new Error(`API Error: ${output}`);
			await download(insightId, output as unknown as string);
		} catch (error) {
			toast.add({
				type: "error",
				title: `Error exporting logs: ${error}`,
			});
			console.error("Error exporting room logs:", error);
		}
	};

	const handlePaginationChange = (
		newPage: number,
		newRowsPerPage: number,
	) => {
		setPage(newPage);
		setRowsPerPage(newRowsPerPage);
		fetchLogs(newRowsPerPage, newPage * newRowsPerPage);
	};

	const updateLogs = (filterValue: AuditLogFilterValue) => {
		//Keep the scope locked to this room regardless of what the filter emits.
		filteredData.current = { ...filterValue, scope };
		setPage(0);
		fetchLogs(rowsPerPage, 0);
	};

	const actions = (
		<>
			<DropdownMenu>
				<DropdownMenuTrigger
					render={
						<Button
							variant="outline"
							size="icon-sm"
							aria-label={t("studio.export")}
						/>
					}
				>
					<Download className="size-4" />
				</DropdownMenuTrigger>
				<DropdownMenuContent>
					<DropdownMenuItem onClick={() => handleExport(false)}>
						{t("studio.exportCsv")}
					</DropdownMenuItem>
					<DropdownMenuItem onClick={() => handleExport(true)}>
						{t("studio.exportPdf")}
					</DropdownMenuItem>
				</DropdownMenuContent>
			</DropdownMenu>
			<Button
				variant="outline"
				size="icon-sm"
				aria-label={t("studio.refresh")}
				onClick={() => fetchLogs(rowsPerPage, page * rowsPerPage)}
			>
				<RefreshCw className="size-4" />
			</Button>
		</>
	);

	return (
		<div className="bg-background flex h-full min-w-0 flex-col gap-4 overflow-auto p-4">
			<div className="flex w-full flex-wrap items-center gap-2">
				<AuditLogFilter
					updateLogs={updateLogs}
					insightId={insightId}
					parent="client"
					scope={scope}
					hideRoomFilter
					hideDateFilter
					actions={actions}
					runFilterPixel={(pixel) =>
						room.runRoomPixel(pixel, false, false)
					}
				/>
			</div>
			{loading ? (
				<div className="flex flex-col gap-4">
					<Skeleton className="h-72 w-full" />
					<Skeleton className="h-72 w-full" />
				</div>
			) : (
				<>
					<AuditLogsSummary logs={logs} totalCount={totalCount} />
					<AuditLogsTimeline logs={logs} />
					<AuditLogsDataTable
						logs={logs}
						totalCount={totalCount}
						page={page}
						rowsPerPage={rowsPerPage}
						onPaginationChange={handlePaginationChange}
					/>
				</>
			)}
		</div>
	);
});

/** The room's activity log. One per sidebar. */
export const ROOM_AUDIT_LOG_PANEL: WorkbenchPanelConfig = {
	name: "Activity",
	icon: ({ className }) => <ScrollTextIcon className={className} />,
	canRename: false,
	mount: "keepAlive",
	content: RoomAuditLogPanel,
};
