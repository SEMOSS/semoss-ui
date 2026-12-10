import { X } from "lucide-react";
import { Link } from "react-router";
import { Badge } from "@semoss/ui/badge";
import { cn } from "@semoss/ui/utils";
import { topicPath } from "@/lib/workspace-paths";
import type { Topic } from "../state/collaboration.types";
import { topicTone } from "../topic-tone";

/** Consistent topic identity using shared semantic data colors; with onRemove, an x inside the pill removes it. */
export function TopicChip({
	topic,
	suggested = false,
	onRemove,
	removeLabel,
}: {
	topic: Topic;
	suggested?: boolean;
	onRemove?: () => void;
	removeLabel?: string;
}) {
	const className = cn(
		"bg-muted text-foreground gap-1.5 rounded-md border-transparent px-2 py-0.5 text-sm font-normal",
		suggested &&
			"border-border text-muted-foreground border-dashed bg-transparent",
	);
	const label = (
		<>
			<span
				aria-hidden="true"
				className={cn(
					"size-2 shrink-0 rounded-xs",
					topicTone(topic.id),
				)}
			/>
			{topic.short}
			{suggested ? "?" : ""}
		</>
	);
	const to = topicPath(topic.id);
	if (!onRemove)
		return (
			<Badge
				variant="outline"
				className={className}
				render={<Link to={to} />}
			>
				{label}
			</Badge>
		);
	return (
		<Badge variant="outline" className={cn(className, "pr-1")}>
			<Link to={to} className="inline-flex items-center gap-1.5">
				{label}
			</Link>
			<button
				type="button"
				aria-label={removeLabel ?? `Remove ${topic.short}`}
				onClick={onRemove}
				className="text-muted-foreground hover:bg-foreground/10 hover:text-foreground focus-visible:ring-ring inline-flex size-4 items-center justify-center rounded-full focus-visible:ring-2 focus-visible:outline-none"
			>
				<X className="size-3" aria-hidden="true" />
			</button>
		</Badge>
	);
}
