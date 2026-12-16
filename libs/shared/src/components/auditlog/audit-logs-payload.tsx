import { FoldVertical, UnfoldVertical } from "lucide-react";
import { useId, useMemo, useState } from "react";
import { useTranslation } from "@semoss/i18n";
import { Button } from "@semoss/ui/button";
import { tryParseJson } from "@semoss/utility/json";
import { JsonViewer } from "../cell-output/json-viewer";

/** Props of {@link AuditLogsPayload}. */
export interface AuditLogsPayloadProps {
	/** The heading over the payload. */
	label: string;
	/** The recorded payload, as it was logged. */
	value: string | null | undefined;
}

/** True when an object or array holds another one, so expanding everything would show more. */
const hasNestedContent = (data: object): boolean =>
	Object.values(data).some(
		(child) => child !== null && typeof child === "object",
	);

/**
 * A recorded request or response: a `JsonViewer` tree with an expand-all control when it is a JSON
 * object or array, and the text as it was logged otherwise.
 */
export const AuditLogsPayload = ({ label, value }: AuditLogsPayloadProps) => {
	const { t } = useTranslation("auditlog");
	const labelId = useId();
	const [expansion, setExpansion] = useState({
		isExpanded: false,
		version: 0,
	});
	const data = useMemo(() => {
		const parsed = value ? tryParseJson(value) : undefined;
		return parsed !== null && typeof parsed === "object" ? parsed : null;
	}, [value]);

	return (
		<section aria-labelledby={labelId} className="flex flex-col gap-1.5">
			<div className="flex min-h-7 items-center justify-between gap-2">
				<span id={labelId} className="text-foreground font-semibold">
					{label}
				</span>
				{data && hasNestedContent(data) ? (
					<Button
						size="sm"
						variant="outline"
						onClick={() =>
							setExpansion((previous) => ({
								isExpanded: !previous.isExpanded,
								version: previous.version + 1,
							}))
						}
					>
						{expansion.isExpanded ? (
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
						{expansion.isExpanded
							? t("detail.collapseAll")
							: t("detail.expandAll")}
					</Button>
				) : null}
			</div>
			<div className="bg-muted/30 min-w-0 rounded-md border p-2">
				{data ? (
					<JsonViewer
						value={data}
						forceOpen={expansion.isExpanded}
						// No version until the first toggle, so the tree opens at its own default depth.
						forceVersion={expansion.version || undefined}
					/>
				) : (
					<div className="text-foreground text-sm leading-relaxed wrap-break-word whitespace-pre-wrap">
						{value || "-"}
					</div>
				)}
			</div>
		</section>
	);
};
