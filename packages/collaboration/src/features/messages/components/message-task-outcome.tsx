import { CircleAlert, Info } from "lucide-react";
import { Muted, P } from "@semoss/ui/typography";
import { cn } from "@semoss/ui/utils";
import type { ConversationMessage } from "../types/message";
import { hasVisibleTaskOutcome } from "../utils/task-outcome";

/** Keep verified limitations visible even when individual tool steps are collapsed. */
export function MessageTaskOutcome({
	outcome,
}: {
	outcome: ConversationMessage["taskOutcome"];
}) {
	if (!outcome || !hasVisibleTaskOutcome(outcome)) return null;
	const limitations = [
		...new Set(outcome.limitations?.filter((text) => text.trim()) ?? []),
	];
	const action = outcome.actionRequired?.trim();
	const needsAttention =
		outcome.status === "PARTIAL" || outcome.status === "BLOCKED";
	const labels = {
		UNKNOWN:
			limitations.length || action ? "Limitations" : "Result details",
		FULFILLED: "Request completed",
		PARTIAL: "Result has limitations",
		BLOCKED: "Work could not be completed",
	};
	const Icon = needsAttention ? CircleAlert : Info;
	return (
		<aside
			aria-label="Task outcome"
			className="flex min-w-0 items-start gap-2 py-2"
		>
			<Icon
				aria-hidden="true"
				className={cn(
					"text-muted-foreground mt-1 size-4 shrink-0",
					needsAttention && "text-warning",
				)}
			/>
			<div className="min-w-0 space-y-1">
				<P className="text-sm font-medium wrap-anywhere">
					{labels[outcome.status]}
				</P>
				{outcome.summary?.trim() && (
					<Muted className="block text-sm wrap-anywhere">
						{outcome.summary}
					</Muted>
				)}
				{limitations
					.filter((text) => text !== outcome.summary)
					.map((text) => (
						<Muted
							key={text}
							className="block text-sm wrap-anywhere"
						>
							{text}
						</Muted>
					))}
				{action && <P className="text-sm wrap-anywhere">{action}</P>}
			</div>
		</aside>
	);
}
