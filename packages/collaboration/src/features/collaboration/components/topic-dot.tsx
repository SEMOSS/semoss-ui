import { cn } from "@semoss/ui/next";
import type { Topic } from "../state/collaboration.types";
import { parseTopicColor } from "../topic-color";
import { topicTone } from "../topic-tone";

/** A topic's marker: the color the owner chose, else the one hashed from its id. Size and shape come from className. */
export function TopicDot({
	topic,
	className,
}: {
	topic: Pick<Topic, "id" | "color">;
	className?: string;
}) {
	const color = parseTopicColor(topic.color);
	return (
		<span
			aria-hidden="true"
			className={cn("shrink-0", className, !color && topicTone(topic.id))}
			style={color ? { backgroundColor: color } : undefined}
		/>
	);
}
