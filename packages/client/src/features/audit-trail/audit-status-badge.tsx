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

/** How an event ended, as an icon in its status color beside the word. */
export function AuditStatusBadge({
	status,
}: AuditStatusBadgeProps): ReactElement {
	const label = auditLabel(AUDIT_STATUS_LABELS, status) || "Unknown";
	return (
		<Badge variant="outline" className="gap-1">
			{status === "SUCCESS" ? (
				<CircleCheck className="text-success size-3.5" aria-hidden />
			) : status === "DENIED" ? (
				<ShieldX className="text-destructive size-3.5" aria-hidden />
			) : status === "FAILURE" ? (
				<CircleX className="text-destructive size-3.5" aria-hidden />
			) : status === "ERROR" ? (
				<TriangleAlert
					className="text-destructive size-3.5"
					aria-hidden
				/>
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
