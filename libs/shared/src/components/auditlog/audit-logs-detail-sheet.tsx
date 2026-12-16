import { useRef } from "react";
import { Sheet, SheetContent } from "@semoss/ui/sheet";
import { AuditLogsDetailDrawer } from "./audit-logs-detail-drawer";
import type { EventData } from "./common";

/** Props of {@link AuditLogsDetailSheet}. */
export interface AuditLogsDetailSheetProps {
	/** Whether the sheet is open. */
	open: boolean;
	/** Called when the sheet asks to open or close. */
	onOpenChange: (open: boolean) => void;
	/** The audit event to show. */
	logDetails: EventData | null;
}

/**
 * The side sheet the activity log's table and timeline open on the selected event. Focus starts on
 * the panel itself, so no action looks selected when it opens.
 */
export const AuditLogsDetailSheet = ({
	open,
	onOpenChange,
	logDetails,
}: AuditLogsDetailSheetProps) => {
	const contentRef = useRef<HTMLDivElement>(null);

	return (
		<Sheet open={open} onOpenChange={onOpenChange}>
			<SheetContent
				ref={contentRef}
				initialFocus={contentRef}
				aria-describedby={undefined}
				side="right"
				className="gap-0 overflow-hidden sm:max-w-xl"
			>
				<AuditLogsDetailDrawer logDetails={logDetails} />
			</SheetContent>
		</Sheet>
	);
};
