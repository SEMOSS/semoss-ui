import { Badge } from "@semoss/ui/badge";
import { cn } from "@semoss/ui/utils";
import { archetypeLabel, type TwinArchetype } from "./api/twin-archetype";

/** A persona's archetype as a small label. */
export function TwinArchetypeBadge({
	archetype,
	className,
}: {
	archetype: TwinArchetype;
	className?: string;
}) {
	return (
		<Badge variant="secondary" className={cn("shrink-0", className)}>
			{archetypeLabel(archetype)}
		</Badge>
	);
}
