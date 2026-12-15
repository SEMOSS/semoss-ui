import { useId } from "react";
import { Card } from "@semoss/ui/next";
import { CollaborationPageHeader } from "@/features/collaboration/components/collaboration-page-header";
import { RulesEditor } from "@/features/collaboration/components/rules-editor";
import { isBrainEnabled } from "@/features/collaboration/state/collaboration.types";
import { useOptionalCollaborationSession } from "@/features/collaboration/state/collaboration-session.context";

/** Keeps assistant context policy separate from source reading and importing. */
export function RulesSettings() {
	const titleId = useId();
	const brainEnabled = isBrainEnabled(
		useOptionalCollaborationSession()?.state.settings,
	);
	return (
		<section className="min-w-0" aria-labelledby={titleId}>
			<CollaborationPageHeader
				titleId={titleId}
				title="Rules"
				description={
					brainEnabled
						? "Manage what is kept from your Digital Twin, and your filing preferences."
						: "Keep specific senders, domains, folders, or keywords out of live search, chat context, and suggestions."
				}
			/>
			<Card className="gap-5 p-5 shadow-none">
				<RulesEditor />
			</Card>
		</section>
	);
}
