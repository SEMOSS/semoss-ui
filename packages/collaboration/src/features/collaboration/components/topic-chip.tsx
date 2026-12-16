import { X } from "lucide-react";
import { Link } from "react-router";
import { Badge } from "@semoss/ui/badge";
import { cn } from "@semoss/ui/utils";
import { topicPath } from "@/lib/workspace-paths";
import type { Topic } from "../state/collaboration.types";
import { topicTone } from "../topic-tone";

/**
 * The board's topic chip: a 20px `muted` tag (`rounded-md`, 12px medium) led by a 6px square in
 * the topic's tone. With onRemove, an x inside the chip removes it.
 */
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
		suggested &&
			"border-border text-muted-foreground border-dashed bg-transparent",
	);
	const label = (
		<>
			<span
				aria-hidden="true"
				className={cn(
					"size-1.5 shrink-0 rounded-xs",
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
				variant="tag"
				className={className}
				render={<Link to={to} />}
			>
				{label}
			</Badge>
		);
	return (
		<Badge variant="tag" className={cn(className, "pr-1")}>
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
