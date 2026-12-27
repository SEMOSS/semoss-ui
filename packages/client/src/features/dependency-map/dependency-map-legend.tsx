import { Info, X } from "lucide-react";
import { useState } from "react";
import { Button } from "@semoss/ui/button";
import {
	Collapsible,
	CollapsibleContent,
	CollapsibleTrigger,
} from "@semoss/ui/collapsible";
import { Small } from "@semoss/ui/typography";
import { type DependencyFamily, FAMILY_ORDER } from "./dependency-graph";
import {
	DELEGATED_LEGEND_LINK,
	DependencyLegendLists,
	type LegendLink,
} from "./dependency-legend-lists";
import { MapControlPill } from "./map-control-pill";
import { MapOverlayCard } from "./map-overlay-card";
import { MapTooltip } from "./map-tooltip";

interface DependencyMapLegendProps {
	/** How many items of each family the map draws: the whole network, an exploration's items, or only those a subset keeps */
	familyCounts: ReadonlyMap<DependencyFamily, number>;
	/** The types shown, or null for all; the others are struck through */
	families: ReadonlySet<DependencyFamily> | null;
	/** Whether access gaps are drawn, so their line is explained */
	isShowingGaps: boolean;
	/** Whether User Access is on, so its delegated access line is explained */
	isShowingAccess: boolean;
}

/**
 * The map's one legend, on the canvas: each type's colour with its count, and
 * the link styles. It starts folded behind a button in a `control` pill on the
 * canvas's bottom right, as the board draws it, and opens above that button,
 * so the canvas stays clear.
 */
export const DependencyMapLegend = ({
	familyCounts: counts,
	families,
	isShowingGaps,
	isShowingAccess,
}: DependencyMapLegendProps) => {
	const [isOpen, setIsOpen] = useState(false);
	const toggleLabel = isOpen ? "Hide the legend" : "Show the legend";
	const links: LegendLink[] = [
		{ label: "Automatic link", className: "border-muted-foreground" },
		{
			label: "Manual link",
			className: "border-muted-foreground border-dashed",
		},
		{ label: "In a cycle", className: "border-warning" },
		DELEGATED_LEGEND_LINK,
		...(isShowingAccess
			? [
					{
						label: "Follows through delegated access",
						className: "border-success",
					},
				]
			: []),
		...(isShowingGaps
			? [{ label: "Can't follow", className: "border-destructive" }]
			: []),
	];

	return (
		<Collapsible open={isOpen} onOpenChange={setIsOpen}>
			{/* the button comes first for the keyboard; the card opens above it */}
			<div className="flex flex-col-reverse items-end gap-2">
				<MapControlPill>
					<MapTooltip label={toggleLabel}>
						<CollapsibleTrigger
							render={
								<Button
									type="button"
									size="icon"
									variant="ghost"
									aria-label={toggleLabel}
								/>
							}
						>
							{isOpen ? (
								<X aria-hidden="true" />
							) : (
								<Info aria-hidden="true" />
							)}
						</CollapsibleTrigger>
					</MapTooltip>
				</MapControlPill>
				<CollapsibleContent>
					<MapOverlayCard className="flex w-76 flex-col gap-2.5 rounded-2xl px-4 py-3.5 text-xs">
						<Small>Legend</Small>
						<DependencyLegendLists
							families={FAMILY_ORDER.filter((family) =>
								counts.has(family),
							).map((family) => ({
								family,
								count: counts.get(family) ?? 0,
								isShown:
									families === null || families.has(family),
							}))}
							links={links}
						/>
					</MapOverlayCard>
				</CollapsibleContent>
			</div>
		</Collapsible>
	);
};
