import {
	CircleX as Cancel,
	CircleCheck as CheckCircleIcon,
	Copy as CopyIcon,
	ChevronDown as KeyboardArrowDownIcon,
	ChevronRight as KeyboardArrowRightIcon,
	FoldVertical as UnfoldLessIcon,
	UnfoldVertical as UnfoldMoreIcon,
} from "lucide-react";
import type { ReactNode } from "react";
import { useCallback, useEffect, useRef, useState } from "react";
import { useTranslation } from "@semoss/i18n";
import { Badge } from "@semoss/ui/badge";
import { Button } from "@semoss/ui/button";
import { toast } from "@semoss/ui/toast";
import { Tooltip, TooltipContent, TooltipTrigger } from "@semoss/ui/tooltip";
import { describeLoggedBilledTo } from "../model-usage-limit/usage-limit-labels";
import {
	type AccessDetail,
	isAccessLevel,
	isAccessReason,
	isAccessRule,
	isAccessVia,
	readAccessDetails,
} from "./access-reason";
import type { EventData } from "./common";
import { TimeDateFormatter } from "./common";

interface JSONTreeViewProps {
	data: unknown;
	expandAll?: boolean;
	isChild?: boolean;
}

const JSONTreeView = ({
	data,
	isChild = false,
	expandAll,
}: JSONTreeViewProps) => {
	const [isExpanded, setIsExpanded] = useState(!isChild);
	const hasNested = data !== null && typeof data === "object";

	useEffect(() => {
		if (expandAll !== undefined && hasNested && isChild) {
			setIsExpanded(expandAll);
		}
	}, [expandAll, hasNested, isChild]);

	const toggleExpand = () => {
		setIsExpanded(!isExpanded);
	};

	/**
	 * Returns a JSX element representing a value in a JSON tree view.
	 * @param {unknown} value - The value to render.
	 * @returns {React.ReactElement | null} - A JSX element representing the value, or null if the value is unknown.
	 */
	const renderValue = (value: unknown) => {
		if (value === null)
			return <span className="text-muted-foreground">null</span>;
		if (typeof value === "string")
			return (
				<span className="text-destructive">&quot;{value}&quot;</span>
			);
		if (typeof value === "number")
			return <span className="text-success">{value}</span>;
		if (typeof value === "boolean")
			return <span className="text-info">{value.toString()}</span>;
		return null;
	};

	if (!hasNested) {
		return <span>{renderValue(data)}</span>;
	}

	const isArray = Array.isArray(data);
	const isEmpty = Object.keys(data as object).length === 0;

	return (
		<div className={isChild ? "ms-[3px]" : "ms-0"}>
			<div className="flex items-center">
				{isChild && (
					// biome-ignore lint/a11y/noStaticElementInteractions: <need events to be handled>
					// biome-ignore lint/a11y/useKeyWithClickEvents: <need onclick event, onkey events may not be appropriate>
					<div
						className="me-1 inline-flex cursor-pointer items-center px-1 [&>svg]:h-4 [&>svg]:w-4"
						onClick={toggleExpand}
					>
						{isExpanded ? (
							<KeyboardArrowDownIcon />
						) : (
							<KeyboardArrowRightIcon />
						)}
					</div>
				)}
				<span className="text-foreground">{isArray ? "[" : "{"}</span>
				{!isExpanded && (
					<span className="text-foreground">
						{isEmpty
							? isArray
								? "]"
								: "}"
							: isArray
								? "...]"
								: "...}"}
					</span>
				)}
			</div>
			{isExpanded && (
				<div>
					{Object.entries(data).map(([key, value]) => (
						<div key={key} className="ms-4">
							{!isArray && (
								<>
									<span className="text-foreground">
										"{key}"
									</span>
									:{" "}
								</>
							)}
							<JSONTreeView
								data={value}
								isChild
								expandAll={expandAll}
							/>
						</div>
					))}
				</div>
			)}
			{isExpanded && (
				<span className="text-foreground">{isArray ? "]" : "}"}</span>
			)}
		</div>
	);
};

/**
 * Returns true if the given data has expandable content.
 * Expandable content is content that is not null and is of type object.
 * This function is used to determine if a JSON tree view should be expanded or not.
 * @param {unknown} data - The data to check for expandable content.
 * @returns {boolean} - True if the data has expandable content, false otherwise.
 */
const hasExpandableContent = (data: unknown): boolean => {
	if (data === null || typeof data !== "object") {
		return false;
	}

	for (const value of Object.values(data)) {
		if (value !== null && typeof value === "object") {
			return true;
		}
	}

	return false;
};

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
		<span className="text-muted-foreground text-xs leading-[1.66]">
			{label}
		</span>
		<span
			className={`text-foreground text-sm leading-[1.43] font-medium ${
				mono ? "font-mono break-all" : ""
			}`}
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
	/** Kept for callers that close the surrounding sheet themselves. */
	handleDrawerClose?: () => void;
}

/**
 * A drawer component for displaying audit log details.
 *
 *
 * @param {logDetails} The audit log details object.
 * @returns {JSX.Element} A JSX element which is a side drwawer.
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
	const [_width, setWidth] = useState(500);
	const [promptExpandAll, setPromptExpandAll] = useState<boolean | undefined>(
		undefined,
	);
	const [responseExpandAll, setResponseExpandAll] = useState<
		boolean | undefined
	>(undefined);
	const drawerRef = useRef(null);
	const isDragging = useRef(false);
	const startX = useRef(0);
	const startWidth = useRef(0);

	const handleMouseMove = useCallback((e: MouseEvent) => {
		if (!isDragging.current) return;
		const delta = startX.current - e.clientX;
		const newWidth = Math.max(500, startWidth.current + delta);
		setWidth(newWidth);
	}, []);

	const handleMouseUp = useCallback(() => {
		isDragging.current = false;
		document.removeEventListener("mousemove", handleMouseMove);
		document.removeEventListener("mouseup", handleMouseUp);
	}, [handleMouseMove]);

	useEffect(() => {
		return () => {
			document.removeEventListener("mousemove", handleMouseMove);
			document.removeEventListener("mouseup", handleMouseUp);
		};
	}, [handleMouseMove, handleMouseUp]);

	/**
	 * Toggle the prompt to expand/collapse.
	 */
	const handlePromptToggle = () => {
		setPromptExpandAll((prev) => !prev);
	};

	/**
	 * Toggle the response to expand/collapse.
	 */
	const handleResponseToggle = () => {
		setResponseExpandAll((prev) => !prev);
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

	/**
	 * Attempts to parse the request of an audit log into a JSON object.
	 *
	 * @returns {unknown|null} The parsed request JSON object, or null if the request is not JSON.
	 */
	const getPromptData = () => {
		if (!logDetails) return null;
		try {
			return JSON.parse(logDetails.request);
		} catch {
			return null;
		}
	};

	/**
	 * Attempts to parse the response of an audit log into a JSON object.
	 *
	 * @returns {unknown|null} The parsed response JSON object, or null if the response is not JSON.
	 */
	const getResponseData = () => {
		if (!logDetails) return null;
		try {
			return JSON.parse(logDetails.response);
		} catch {
			return null;
		}
	};

	const promptData = logDetails ? getPromptData() : null; // request data in json or null
	const responseData = logDetails ? getResponseData() : null; // response data in json or null
	const showPromptExpandButton =
		promptData && hasExpandableContent(promptData); //show request prompt expand button
	const showResponseExpandButton =
		responseData && hasExpandableContent(responseData); //show request prompt expand button
	//if no logs, then display no details available
	if (!logDetails)
		return (
			<span className="text-sm leading-[1.43] font-normal tracking-normal">
				{t("detail.noDetails")}
			</span>
		);
	return (
		<div
			ref={drawerRef}
			className="bg-card end-0 top-20 flex h-full min-w-[500px] flex-col"
		>
			<div className="bg-muted/60 flex items-center justify-between gap-2 border-b py-2 ps-3 pe-12">
				<span className="text-foreground text-base leading-normal font-normal">
					{t("detail.title")}
				</span>
				<Tooltip>
					<TooltipTrigger
						render={
							<Button
								aria-label={t("detail.copyJsonTooltip")}
								size="sm"
								variant="outline"
								onClick={handleCopyJson}
							/>
						}
					>
						<CopyIcon className="h-4 w-4" />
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
				<div className="bg-card flex-1 overflow-y-auto">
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
					<div className="px-4 py-3">
						<div className="mb-1.5 flex items-center justify-between">
							<span className="text-foreground font-semibold">
								{t("detail.fields.request")}
							</span>
							{showPromptExpandButton && (
								<Button
									size="sm"
									variant="outline"
									onClick={handlePromptToggle}
								>
									{promptExpandAll ? (
										<UnfoldLessIcon />
									) : (
										<UnfoldMoreIcon />
									)}
									{promptExpandAll
										? t("detail.collapseAll")
										: t("detail.expandAll")}
								</Button>
							)}
						</div>
						<div className="border-border mb-4 rounded-md border">
							{promptData ? (
								<div className="text-foreground overflow-x-auto rounded p-2 font-[inter] text-sm leading-[1.4]">
									<JSONTreeView
										data={promptData}
										expandAll={promptExpandAll}
									/>
								</div>
							) : (
								<div className="text-foreground p-2 text-sm leading-relaxed break-words whitespace-pre-wrap">
									{logDetails.request}
								</div>
							)}
						</div>
						<div className="mb-1.5 flex items-center justify-between">
							<span className="text-foreground font-semibold">
								{t("detail.fields.response")}
							</span>
							{showResponseExpandButton && (
								<Button
									size="sm"
									variant="outline"
									onClick={handleResponseToggle}
								>
									{responseExpandAll ? (
										<UnfoldLessIcon />
									) : (
										<UnfoldMoreIcon />
									)}
									{responseExpandAll
										? t("detail.collapseAll")
										: t("detail.expandAll")}
								</Button>
							)}
						</div>
						<div className="border-border bg-muted/30 rounded-md border">
							{responseData ? (
								<div className="text-foreground overflow-x-auto rounded p-2 font-[inter] text-sm leading-[1.4]">
									<JSONTreeView
										data={responseData}
										expandAll={responseExpandAll}
									/>
								</div>
							) : (
								<div className="text-foreground p-2 text-sm leading-relaxed break-words whitespace-pre-wrap">
									{logDetails.response}
								</div>
							)}
						</div>
					</div>
				</div>
			)}
		</div>
	);
};
