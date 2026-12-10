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
			<span className="bg-primary text-primary-foreground flex size-6 shrink-0 items-center justify-center rounded-full text-xs font-semibold">
				{number}
			</span>
			<div>
				<p className="text-sm font-medium">{title}</p>
				<p className="text-muted-foreground text-xs">{description}</p>
			</div>
		</div>
	);
}
