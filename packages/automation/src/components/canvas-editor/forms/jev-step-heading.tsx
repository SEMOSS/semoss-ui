import { Badge } from "@semoss/ui/badge";

interface JevStepHeadingProps {
	number: number;
	title: string;
	description: string;
}

/** Labels one stage in the guided JEV authoring flow. */
export function JevStepHeading({
	number,
	title,
	description,
}: JevStepHeadingProps) {
	return (
		<div className="flex items-start gap-3">
			<Badge className="size-6 px-0 font-semibold">{number}</Badge>
			<div>
				<p className="text-sm font-medium">{title}</p>
				<p className="text-muted-foreground text-xs">{description}</p>
			</div>
		</div>
	);
}
