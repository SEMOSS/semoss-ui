import { useId } from "react";
import { Link } from "react-router";
import { buttonVariants } from "@semoss/ui/button";
import {
	Card,
	CardContent,
	CardDescription,
	CardHeader,
	CardTitle,
} from "@semoss/ui/card";
import { cn } from "@semoss/ui/utils";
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
			<Card>
				<CardHeader className="border-b">
					<CardTitle id={titleId}>Rules</CardTitle>
					<CardDescription>
						{brainEnabled
							? "Manage what is kept from your Digital Twin, and your filing preferences."
							: "Keep specific senders, domains, folders, or keywords out of live search, chat context, and suggestions."}
					</CardDescription>
				</CardHeader>
				<CardContent>
					<RulesEditor />
					<Link
						to="/brain/sources"
						className={cn(
							buttonVariants({ variant: "outline" }),
							"self-start",
						)}
					>
						Open connections
					</Link>
				</CardContent>
			</Card>
		</section>
	);
}
