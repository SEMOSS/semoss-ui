import { CircleX, Copy, X } from "lucide-react";
import { useTranslation } from "@semoss/i18n";
import {
	Alert,
	AlertDescription,
	Badge,
	Button,
	Sheet,
	SheetClose,
	SheetContent,
	SheetDescription,
	SheetTitle,
	toast,
} from "@semoss/ui/next";
import {
	formatProjectErrorPayload,
	type ProjectErrorEvent,
} from "./project-errors-model";
import { useProjectErrorDetail } from "./use-project-errors";

/** Uses the Activity Log drawer pattern for selected error diagnostics, opening on the right. */
export function ProjectErrorDetails({
	event,
	project,
	engine,
	onClose,
	onRestoreFocus,
}: {
	event: ProjectErrorEvent;
	project: string;
	engine: boolean;
	onClose: () => void;
	onRestoreFocus: () => void;
}) {
	const { t, i18n } = useTranslation(["projectErrors", "auditlog"]);
	const { data, loading, failed, refresh } = useProjectErrorDetail(
		project,
		event.id,
		engine,
	);
	const fields = [
		[
			"when",
			new Intl.DateTimeFormat(i18n.resolvedLanguage, {
				dateStyle: "long",
				timeStyle: "long",
			}).format(new Date(event.when)),
		],
		["errorType", event.errorType],
		["userName", event.userName],
		["userId", event.userId],
		["userEmail", event.userEmail],
		...(event.engineId
			? [
					["engineId", event.engineId],
					["providerStatus", event.providerStatus],
					["providerReason", event.providerReason],
				]
			: []),
	];
	const copyJson = async () => {
		if (!data) return;
		try {
			await navigator.clipboard.writeText(
				JSON.stringify({ ...event, ...data }, null, 2),
			);
			toast.success(t("auditlog:detail.copySuccess"));
		} catch (error) {
			toast.error(
				t("auditlog:detail.copyFailed", { error: String(error) }),
			);
		}
	};
	return (
		<Sheet
			open
			onOpenChange={(open) => {
				if (!open) onClose();
			}}
		>
			<SheetContent
				side="right"
				showCloseButton={false}
				className="bg-card w-full min-w-0 gap-0 sm:max-w-xl"
				onCloseAutoFocus={(event) => {
					event.preventDefault();
					onRestoreFocus();
				}}
			>
				<div className="bg-muted/60 flex shrink-0 items-center justify-between gap-2 border-b px-3 py-2">
					<SheetTitle className="text-primary text-base font-normal">
						{t("details")}
					</SheetTitle>
					<div className="flex items-center gap-2">
						<Button
							size="sm"
							variant="outline"
							onClick={copyJson}
							disabled={!data}
							aria-label={t("auditlog:detail.copyJsonTooltip")}
						>
							<Copy className="size-4" />
							{t("auditlog:detail.copyJson")}
						</Button>
						<SheetClose asChild>
							<Button
								size="icon-sm"
								variant="ghost"
								aria-label={t("closeDetails")}
							>
								<X className="size-4" />
							</Button>
						</SheetClose>
					</div>
				</div>
				<SheetDescription className="sr-only">
					{t("detailsDescription")}
				</SheetDescription>
				<div className="min-h-0 flex-1 overflow-y-auto">
					<div className="flex items-start justify-between gap-3 border-b px-4 py-3">
						<div className="flex min-w-0 flex-col">
							<h3 className="text-base font-semibold break-all">
								{event.operation}
							</h3>
							<span className="text-muted-foreground text-sm">
								{t(`categories.${event.category}`)}
							</span>
						</div>
						<Badge
							variant="outline"
							className="bg-destructive/10 text-destructive shrink-0 border-0"
						>
							<CircleX className="size-3.5" />
							{t(`outcomes.${event.outcome}`)}
						</Badge>
					</div>
					<dl className="grid grid-cols-2 gap-x-4 gap-y-3 border-b px-4 py-3">
						{fields.map(([label, value]) => (
							<div
								key={label}
								className="flex min-w-0 flex-col gap-0.5"
							>
								<dt className="text-muted-foreground text-xs">
									{t(label)}
								</dt>
								<dd className="text-sm font-medium break-all">
									{value || t("notRecorded")}
								</dd>
							</div>
						))}
					</dl>
					{loading && (
						<p
							role="status"
							className="text-muted-foreground px-4 py-3 text-sm"
						>
							{t("loadingDetails")}
						</p>
					)}
					{failed && (
						<div className="p-4">
							<Alert variant="destructive">
								<AlertDescription>
									{t("detailsError")}
									<Button
										variant="outline"
										size="sm"
										onClick={refresh}
									>
										{t("refresh")}
									</Button>
								</AlertDescription>
							</Alert>
						</div>
					)}
					{data && (
						<>
							<dl className="grid gap-3 border-b px-4 py-3">
								{[
									["appId", data.appId],
									["roomId", data.roomId],
									["insightId", data.insightId],
								].map(([label, value]) => (
									<div
										key={label}
										className="flex min-w-0 flex-col gap-0.5"
									>
										<dt className="text-muted-foreground text-xs">
											{t(label)}
										</dt>
										<dd className="font-mono text-sm font-medium break-all">
											{value || t("notRecorded")}
										</dd>
									</div>
								))}
							</dl>
							<div className="space-y-4 px-4 py-3">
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
									<section key={label} aria-label={t(label)}>
										<h4 className="mb-1.5 text-sm font-semibold">
											{t(label)}
										</h4>
										<div
											className={`rounded-md border ${label === "responseText" ? "bg-muted/30" : ""}`}
										>
											{text ? (
												<pre className="max-h-72 overflow-auto p-2 font-mono text-sm break-all whitespace-pre-wrap">
													{formatProjectErrorPayload(
														text,
													)}
												</pre>
											) : (
												<p className="text-muted-foreground p-2 text-sm">
													{t(
														data.payloadStatus ===
															"NOT_TRACKED"
															? "payloadNotTracked"
															: data.payloadStatus ===
																	"LEGACY"
																? "payloadLegacy"
																: "payloadUnavailable",
													)}
												</p>
											)}
										</div>
										{truncated && (
											<p className="text-muted-foreground mt-2 text-xs">
												{t("payloadTruncated")}
											</p>
										)}
									</section>
								))}
								<section aria-label={t("stackTrace")}>
									<h4 className="mb-1.5 text-sm font-semibold">
										{t("stackTrace")}
									</h4>
									<div className="bg-muted/30 rounded-md border">
										{data.stackTrace ? (
											<pre className="max-h-96 overflow-auto p-2 font-mono text-xs break-all whitespace-pre-wrap">
												{data.stackTrace}
											</pre>
										) : (
											<p className="text-muted-foreground p-2 text-sm">
												{t("noStackTrace")}
											</p>
										)}
									</div>
									{data.stackTraceTruncated && (
										<p className="text-muted-foreground mt-2 text-xs">
											{t("traceTruncated")}
										</p>
									)}
								</section>
							</div>
						</>
					)}
					<details className="border-t px-4 py-3">
						<summary className="cursor-pointer text-sm font-semibold">
							{t("technicalReferences")}
						</summary>
						<dl className="mt-3 grid gap-3">
							{[
								["eventId", event.id],
								["requestId", event.requestId],
							].map(([label, value]) => (
								<div
									key={label}
									className="flex min-w-0 flex-col gap-0.5"
								>
									<dt className="text-muted-foreground text-xs">
										{t(label)}
									</dt>
									<dd className="font-mono text-sm font-medium break-all">
										{value || t("notRecorded")}
									</dd>
								</div>
							))}
						</dl>
					</details>
				</div>
			</SheetContent>
		</Sheet>
	);
}
