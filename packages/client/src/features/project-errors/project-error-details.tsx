import { useEffect, useRef } from "react";
import { useTranslation } from "@semoss/i18n";
import { Alert, AlertDescription, Button } from "@semoss/ui/next";
import {
	formatProjectErrorPayload,
	type ProjectErrorEvent,
} from "./project-errors-model";
import { useProjectErrorDetail } from "./use-project-errors";

/** Keeps selected diagnostics beside the list without blocking filtering or row navigation. */
export function ProjectErrorDetails({
	event,
	project,
	engine,
	onClose,
}: {
	event: ProjectErrorEvent;
	project: string;
	engine: boolean;
	onClose: () => void;
}) {
	const { t, i18n } = useTranslation("projectErrors");
	const title = useRef<HTMLHeadingElement>(null);
	const { data, loading, failed, refresh } = useProjectErrorDetail(
		project,
		event.id,
		engine,
	);
	useEffect(() => {
		title.current?.focus();
	}, []);
	const fields = [
		[
			"when",
			new Intl.DateTimeFormat(i18n.resolvedLanguage, {
				dateStyle: "long",
				timeStyle: "long",
			}).format(new Date(event.when)),
		],
		["operation", event.operation],
		["category", t(`categories.${event.category}`)],
		["errorType", event.errorType],
		["outcome", t(`outcomes.${event.outcome}`)],
		...(event.engineId
			? [
					["engineId", event.engineId],
					["providerStatus", event.providerStatus],
					["providerReason", event.providerReason],
				]
			: []),
		["userId", event.userId],
		["userName", event.userName],
		["userEmail", event.userEmail],
	];
	return (
		<aside
			aria-labelledby="error-details-title"
			className="bg-card order-first w-full min-w-0 rounded-xl border p-4 xl:sticky xl:top-4 xl:max-h-screen xl:w-96 xl:shrink-0 xl:overflow-y-auto"
			onKeyDown={(event) => {
				if (event.key === "Escape") {
					event.stopPropagation();
					onClose();
				}
			}}
		>
			<div className="flex items-center justify-between gap-2">
				<h3
					id="error-details-title"
					ref={title}
					tabIndex={-1}
					className="text-base font-semibold outline-none"
				>
					{t("details")}
				</h3>
				<Button size="sm" variant="ghost" onClick={onClose}>
					{t("closeDetails")}
				</Button>
			</div>
			<p className="text-muted-foreground mt-2 text-sm">
				{t("detailsDescription")}
			</p>
			<dl className="mt-4 grid gap-3">
				{fields.map(([label, value]) => (
					<div key={label}>
						<dt className="text-muted-foreground text-xs">
							{t(label)}
						</dt>
						<dd className="text-sm break-all">
							{value || t("notRecorded")}
						</dd>
					</div>
				))}
			</dl>
			{loading && (
				<p role="status" className="text-muted-foreground mt-4 text-sm">
					{t("loadingDetails")}
				</p>
			)}
			{failed && (
				<Alert variant="destructive" className="mt-4">
					<AlertDescription>
						{t("detailsError")}
						<Button variant="outline" size="sm" onClick={refresh}>
							{t("refresh")}
						</Button>
					</AlertDescription>
				</Alert>
			)}
			{data && (
				<>
					<dl className="mt-4 grid gap-3 border-t pt-4">
						{[
							["appId", data.appId],
							["roomId", data.roomId],
							["insightId", data.insightId],
						].map(([label, value]) => (
							<div key={label}>
								<dt className="text-muted-foreground text-xs">
									{t(label)}
								</dt>
								<dd className="text-sm break-all">
									{value || t("notRecorded")}
								</dd>
							</div>
						))}
					</dl>
					{[
						{
							label: "requestText",
							text: data.requestText,
							truncated: data.requestTruncated,
						},
						{
							label: "responseText",
							text: data.responseText,
							truncated: data.responseTruncated,
						},
					].map(({ label, text, truncated }) => (
						<details
							key={label}
							open
							className="mt-4 border-t pt-4"
						>
							<summary className="cursor-pointer text-sm font-semibold">
								{t(label)}
							</summary>
							{text ? (
								<pre className="bg-muted mt-2 max-h-72 overflow-auto rounded-md p-3 font-mono text-xs break-all whitespace-pre-wrap">
									{formatProjectErrorPayload(text)}
								</pre>
							) : (
								<p className="text-muted-foreground mt-2 text-sm">
									{t(
										data.payloadStatus === "NOT_TRACKED"
											? "payloadNotTracked"
											: data.payloadStatus === "LEGACY"
												? "payloadLegacy"
												: "payloadUnavailable",
									)}
								</p>
							)}
							{truncated && (
								<p className="text-muted-foreground mt-2 text-xs">
									{t("payloadTruncated")}
								</p>
							)}
						</details>
					))}
					<h4 className="mt-4 text-sm font-semibold">
						{t("stackTrace")}
					</h4>
					{data.stackTrace ? (
						<pre className="bg-muted mt-2 max-h-96 overflow-auto rounded-md p-3 font-mono text-xs break-all whitespace-pre-wrap">
							{data.stackTrace}
						</pre>
					) : (
						<p className="text-muted-foreground mt-2 text-sm">
							{t("noStackTrace")}
						</p>
					)}
					{data.stackTraceTruncated && (
						<p className="text-muted-foreground mt-2 text-xs">
							{t("traceTruncated")}
						</p>
					)}
				</>
			)}
			<details className="mt-4 border-t pt-4">
				<summary className="cursor-pointer text-sm font-semibold">
					{t("technicalReferences")}
				</summary>
				<dl className="mt-3 grid gap-3">
					{[
						["eventId", event.id],
						["requestId", event.requestId],
					].map(([label, value]) => (
						<div key={label}>
							<dt className="text-muted-foreground text-xs">
								{t(label)}
							</dt>
							<dd className="text-sm break-all">
								{value || t("notRecorded")}
							</dd>
						</div>
					))}
				</dl>
			</details>
		</aside>
	);
}
