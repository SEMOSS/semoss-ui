import { useTranslation } from "@semoss/i18n";
import {
	Dialog,
	DialogContent,
	DialogDescription,
	DialogHeader,
	DialogTitle,
} from "@semoss/ui/next";
import type { ProjectErrorEvent } from "./project-errors-model";

/** Displays the occurrence metadata and session actor visible to the project owner. */
export function ProjectErrorDetails({
	event,
	onClose,
}: {
	event: ProjectErrorEvent | null;
	onClose: () => void;
}) {
	const { t, i18n } = useTranslation("projectErrors");
	const fields = event
		? [
				["eventId", event.id],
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
				["reference", event.requestId],
				...(event.engineId
					? [
							["engineId", event.engineId],
							["providerStatus", event.providerStatus],
							["providerReason", event.providerReason],
						]
					: []),
				["userId", event.userId],
				["userType", event.userType],
				["userName", event.userName],
				["userEmail", event.userEmail],
			]
		: [];
	return (
		<Dialog
			open={event !== null}
			onOpenChange={(open) => {
				if (!open) onClose();
			}}
		>
			<DialogContent className="max-h-screen overflow-y-auto">
				<DialogHeader>
					<DialogTitle>{t("details")}</DialogTitle>
					<DialogDescription>
						{t("detailsDescription")}
					</DialogDescription>
				</DialogHeader>
				<dl className="grid gap-3">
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
			</DialogContent>
		</Dialog>
	);
}
