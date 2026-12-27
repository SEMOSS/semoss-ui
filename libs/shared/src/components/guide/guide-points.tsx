/** Props for {@link GuidePoints}. */
interface GuidePointsProps {
	/** The points, in order */
	points: readonly string[];
}

/** A guide section's points, as a list with a dot before each. */
export const GuidePoints = ({ points }: GuidePointsProps) => (
	<ul className="flex flex-col gap-2">
		{points.map((point) => (
			<li key={point} className="flex gap-2">
				<span
					aria-hidden
					className="bg-foreground mt-2 size-1.5 shrink-0 rounded-full"
				/>
				<span>{point}</span>
			</li>
		))}
	</ul>
);
