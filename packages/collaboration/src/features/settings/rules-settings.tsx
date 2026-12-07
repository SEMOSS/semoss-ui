import { useId } from "react";
import { Link } from "react-router";
import { Button, Card, H2, P } from "@semoss/ui/next";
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
			<Card className="gap-5 p-5 shadow-none">
				<header className="space-y-2 border-b pb-4">
					<H2 id={titleId} className="text-xl font-medium">
						Rules
					</H2>
					<P className="text-muted-foreground text-base">
						{brainEnabled
							? "Manage what is kept from your Digital Twin, and your filing preferences."
							: "Keep specific senders, domains, folders, or keywords out of live search, chat context, and suggestions."}
					</P>
				</header>
				<RulesEditor />
				<Button asChild variant="outline" className="self-start">
					<Link to="/brain/sources">Open connections</Link>
				</Button>
			</Card>
		</section>
	);
}
