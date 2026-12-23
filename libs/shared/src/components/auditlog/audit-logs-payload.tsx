import { FoldVertical, UnfoldVertical } from "lucide-react";
import { useId, useMemo } from "react";
import { useTranslation } from "@semoss/i18n";
import { Button } from "@semoss/ui/button";
import { tryParseJson } from "@semoss/utility/json";
import { JsonViewer } from "../cell-output/json-viewer";
import { useJsonExpansion } from "../cell-output/use-json-expansion";

/** Props of {@link AuditLogsPayload}. */
export interface AuditLogsPayloadProps {
	/** The heading over the payload. */
	label: string;
	/** The recorded payload, as it was logged. */
	value: string | null | undefined;
}

/**
 * A recorded request or response: a `JsonViewer` tree with an expand-all control when it is a JSON
 * object or array, and the text as it was logged otherwise.
 */
export const AuditLogsPayload = ({ label, value }: AuditLogsPayloadProps) => {
	const { t } = useTranslation("auditlog");
	const labelId = useId();
	const data = useMemo(() => {
		const parsed = value ? tryParseJson(value) : undefined;
		return parsed !== null && typeof parsed === "object" ? parsed : null;
	}, [value]);
	const { canToggle, isExpanded, toggle, viewerProps } =
		useJsonExpansion(data);

	return (
		<section aria-labelledby={labelId} className="flex flex-col gap-1.5">
			<div className="flex min-h-7 items-center justify-between gap-2">
				<span id={labelId} className="text-foreground font-semibold">
					{label}
				</span>
				{canToggle ? (
					<Button size="sm" variant="outline" onClick={toggle}>
						{isExpanded ? (
							<FoldVertical
								data-icon="inline-start"
								aria-hidden="true"
							/>
						) : (
							<UnfoldVertical
								data-icon="inline-start"
								aria-hidden="true"
							/>
						)}
						{isExpanded
							? t("detail.collapseAll")
							: t("detail.expandAll")}
					</Button>
				) : null}
			</div>
			<div className="bg-muted/30 min-w-0 rounded-md border p-2">
				{data ? (
					<JsonViewer value={data} {...viewerProps} />
				) : (
					<div className="text-foreground text-sm leading-relaxed wrap-break-word whitespace-pre-wrap">
						{value || "-"}
					</div>
				)}
			</div>
		</section>
	);
};
