import {
	CircleCheck,
	CircleQuestionMark,
	CircleX,
	ShieldX,
	TriangleAlert,
} from "lucide-react";
import type { ReactElement } from "react";
import { Badge } from "@semoss/ui/badge";
import { AUDIT_STATUS_LABELS, auditLabel } from "./audit-labels";

interface AuditStatusBadgeProps {
	/** The stored outcome: SUCCESS, FAILURE, DENIED or ERROR */
	status: unknown;
}

/** The tinted status variant of each stored status; anything else is neutral. */
const STATUS_VARIANTS: Readonly<
	Record<string, "success" | "destructive" | "secondary">
> = {
	SUCCESS: "success",
	DENIED: "destructive",
	FAILURE: "destructive",
	ERROR: "destructive",
};

/** How an event ended, as a status-tinted chip with an icon beside the word, so it reads apart from the outlined severity pill. */
export function AuditStatusBadge({
	status,
}: AuditStatusBadgeProps): ReactElement {
	const label = auditLabel(AUDIT_STATUS_LABELS, status) || "Unknown";
	return (
		<Badge
			variant={STATUS_VARIANTS[String(status)] ?? "secondary"}
			className="gap-1"
		>
			{status === "SUCCESS" ? (
				<CircleCheck className="size-3.5" aria-hidden />
			) : status === "DENIED" ? (
				<ShieldX className="size-3.5" aria-hidden />
			) : status === "FAILURE" ? (
				<CircleX className="size-3.5" aria-hidden />
			) : status === "ERROR" ? (
				<TriangleAlert className="size-3.5" aria-hidden />
			) : (
				<CircleQuestionMark
					className="text-muted-foreground size-3.5"
					aria-hidden
				/>
			)}
			{label}
		</Badge>
	);
}
