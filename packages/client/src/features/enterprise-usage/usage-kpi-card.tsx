import type { ReactElement } from "react";
import { Card, CardContent } from "@semoss/ui/card";
import { Muted, P } from "@semoss/ui/typography";

/** Props for {@link UsageKpiCard}. */
interface UsageKpiCardProps {
	/** What the figure counts, such as "Activity Events" */
	label: string;
	/** The formatted figure, or a dash when it is unavailable */
	value: string;
	/** How to read the figure, such as its change from the benchmark */
	description: string;
}

/** One headline figure of a usage view, under its label and over a note on how to read it. */
export function UsageKpiCard({
	label,
	value,
	description,
}: UsageKpiCardProps): ReactElement {
	return (
		<Card size="sm">
			<CardContent className="gap-1">
				<Muted>{label}</Muted>
				<P className="text-xl font-semibold tabular-nums">{value}</P>
				<Muted>{description}</Muted>
			</CardContent>
		</Card>
	);
}
