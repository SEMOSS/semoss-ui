import {
	CircleX as Cancel,
	CircleCheck as CheckCircleIcon,
	Copy as CopyIcon,
} from "lucide-react";
import type { ReactNode } from "react";
import { useCallback } from "react";
import { useTranslation } from "@semoss/i18n";
import { Badge } from "@semoss/ui/badge";
import { Button } from "@semoss/ui/button";
import { SheetTitle } from "@semoss/ui/sheet";
import { toast } from "@semoss/ui/toast";
import { Tooltip, TooltipContent, TooltipTrigger } from "@semoss/ui/tooltip";
import { cn } from "@semoss/ui/utils";
import { describeLoggedBilledTo } from "../model-usage-limit/usage-limit-labels";
import {
	type AccessDetail,
	isAccessLevel,
	isAccessReason,
	isAccessRule,
	isAccessVia,
	readAccessDetails,
} from "./access-reason";
import { AuditLogsPayload } from "./audit-logs-payload";
import type { EventData } from "./common";
import { TimeDateFormatter } from "./common";

//Matches the table/timeline: success is truthy and not the string "false".
const isSuccessStatus = (status: unknown) =>
	Boolean(status) && status !== "false";

interface DetailFieldProps {
	label: string;
	value: ReactNode;
	/** Render the value monospace + break-all (for long ids). */
	mono?: boolean;
}

//A single label/value pair in the detail grid.
const DetailField = ({ label, value, mono = false }: DetailFieldProps) => (
	<div className="flex min-w-0 flex-col gap-0.5">
		<span className="text-muted-foreground text-xs leading-5">{label}</span>
		<span
			className={cn(
				"text-foreground text-sm font-medium",
				mono ? "font-mono break-all" : "wrap-break-word",
			)}
		>
			{value === null || value === undefined || value === ""
				? "-"
				: value}
		</span>
	</div>
);

/** Props of {@link AuditLogsDetailDrawer}. */
interface AuditLogsDetailDrawerProps {
	/** The selected audit event; the drawer shows an empty state without one. */
	logDetails: EventData | null;
}

/**
 * The contents of the audit detail sheet: a header with the title and the copy action, over a
 * scrolling body. It fills the `SheetContent` it is placed in, which owns the width, the surface,
 * and the corners.
 */
export const AuditLogsDetailDrawer = (props: AuditLogsDetailDrawerProps) => {
	const { logDetails } = props;
	const { t } = useTranslation("auditlog");

	/**
	 * A detail behind the access reason in words: a level, how the call was made
	 * and the platform's rule are named, and ids, names and counts are shown as
	 * they are.
	 *
	 * @param detail - the detail
	 * @returns the words
	 */
	const describeAccessDetail = ({ key, value }: AccessDetail): string => {
		if (
			(key === "level" || key === "levelNeeded") &&
			isAccessLevel(value)
		) {
			return t(`accessLevels.${value}`);
		}
		if (key === "via" && isAccessVia(value)) {
			return t(`accessVia.${value}`);
		}
		if (key === "rule" && isAccessRule(value)) {
			return t(`accessRules.${value}`);
		}
		return value;
	};
	/**
	 * Copy the full audit log record as formatted JSON, so it can be pulled out
	 * and compared (e.g. confirming two similar-looking rows have distinct
	 * span/request ids). Copies every field, not just the visible columns.
	 */
	const handleCopyJson = useCallback(async () => {
		if (!logDetails) return;
		try {
			await navigator.clipboard.writeText(
				JSON.stringify(logDetails, null, 2),
			);
			toast.add({ type: "success", title: t("detail.copySuccess") });
		} catch (error) {
			toast.add({
				type: "error",
				title: t("detail.copyFailed", { error: String(error) }),
			});
		}
	}, [logDetails, t]);

	//if no logs, then display no details available
	if (!logDetails)
		return <SheetTitle className="p-4">{t("detail.noDetails")}</SheetTitle>;
	return (
		<div className="flex min-h-0 flex-1 flex-col">
			{/* The end padding keeps the copy action clear of the sheet's close button. */}
			<div className="bg-muted/60 flex shrink-0 items-center justify-between gap-2 border-b py-3.5 ps-4 pe-12">
				<SheetTitle>{t("detail.title")}</SheetTitle>
				<Tooltip>
					<TooltipTrigger
						render={
							<Button
								size="sm"
								variant="outline"
								onClick={handleCopyJson}
							/>
						}
					>
						<CopyIcon data-icon="inline-start" aria-hidden="true" />
						{t("detail.copyJson")}
					</TooltipTrigger>
					<TooltipContent
						sideOffset={4}
						className="max-w-xs break-words"
					>
						{t("detail.copyJsonTooltip")}
					</TooltipContent>
				</Tooltip>
			</div>

			{logDetails && (
				<div className="min-h-0 flex-1 overflow-y-auto">
					{/* Title + status badge */}
					<div className="flex items-start justify-between gap-3 border-b px-4 py-3">
						<div className="flex min-w-0 flex-col">
							<span className="text-foreground text-base leading-snug font-semibold break-all">
								{logDetails.methodName ||
									logDetails.engineName ||
									t("common.event")}
							</span>
							<span className="text-muted-foreground text-sm">
								{logDetails.engineName}
								{logDetails.engineType
									? ` · ${logDetails.engineType}`
									: ""}
							</span>
						</div>
						<Badge
							variant={
								isSuccessStatus(logDetails.status)
									? "success"
									: "destructive"
							}
							className="shrink-0"
						>
							{isSuccessStatus(logDetails.status) ? (
								<CheckCircleIcon />
							) : (
								<Cancel />
							)}
							{isSuccessStatus(logDetails.status)
								? t("common.success")
								: t("common.failed")}
						</Badge>
					</div>

					{/* Metrics, user, timing */}
					<div className="grid grid-cols-2 gap-x-4 gap-y-3 border-b px-4 py-3">
						<DetailField
							label={t("detail.fields.latency")}
							value={`${logDetails.latency}ms`}
						/>
						<DetailField
							label={t("detail.fields.tokens")}
							value={logDetails.tokens}
						/>
						<DetailField
							label={t("detail.fields.promptTokens")}
							value={logDetails.promptTokens}
						/>
						<DetailField
							label={t("detail.fields.responseTokens")}
							value={logDetails.responseTokens}
						/>
						<DetailField
							label={t("detail.fields.cacheRead")}
							value={logDetails.cacheReadTokens}
						/>
						<DetailField
							label={t("detail.fields.cacheWrite")}
							value={logDetails.cacheCreationTokens}
						/>
						<DetailField
							label={t("detail.fields.billedTo")}
							value={describeLoggedBilledTo(
								logDetails.billedSourceType,
								logDetails.billedSubjectId,
								logDetails.billedSubjectType,
							)}
						/>
						<DetailField
							label={t("detail.fields.user")}
							value={logDetails.userName}
						/>
						<DetailField
							label={t("detail.fields.userId")}
							value={logDetails.userId}
						/>
						<DetailField
							label={t("detail.fields.start")}
							value={`${TimeDateFormatter(logDetails.startTime).date} ${TimeDateFormatter(logDetails.startTime).time}`}
						/>
						<DetailField
							label={t("detail.fields.end")}
							value={`${TimeDateFormatter(logDetails.endTime).date} ${TimeDateFormatter(logDetails.endTime).time}`}
						/>
						<DetailField
							label={t("detail.fields.logTimestamp")}
							value={`${TimeDateFormatter(logDetails.logTimestamp).date} ${TimeDateFormatter(logDetails.logTimestamp).time}`}
						/>
					</div>

					{/* Why the access check let the call through, and the details behind it */}
					{isAccessReason(logDetails.accessReason) ? (
						<div className="grid grid-cols-2 gap-x-4 gap-y-3 border-b px-4 py-3">
							<DetailField
								label={t("detail.fields.access")}
								value={t(
									`accessReasons.${logDetails.accessReason}`,
								)}
							/>
							{readAccessDetails(logDetails.accessDetails).map(
								(detail) => (
									<DetailField
										key={detail.key}
										label={t(`accessDetails.${detail.key}`)}
										value={describeAccessDetail(detail)}
										mono={detail.key.endsWith("Id")}
									/>
								),
							)}
						</div>
					) : null}

					{/* Trace identifiers (full width, monospace for easy comparison) */}
					<div className="flex flex-col gap-3 border-b px-4 py-3">
						<DetailField
							label={t("detail.fields.sessionId")}
							value={logDetails.sessionId}
							mono
						/>
						<DetailField
							label={t("detail.fields.requestId")}
							value={logDetails.requestId}
							mono
						/>
						<DetailField
							label={t("detail.fields.spanId")}
							value={logDetails.spanId}
							mono
						/>
					</div>

					{/* Request / Response payloads */}
					<div className="flex flex-col gap-4 px-4 py-3">
						<AuditLogsPayload
							label={t("detail.fields.request")}
							value={logDetails.request}
						/>
						<AuditLogsPayload
							label={t("detail.fields.response")}
							value={logDetails.response}
						/>
					</div>
				</div>
			)}
		</div>
	);
};
