import { type LucideIcon, Network, UserCheck, Waypoints } from "lucide-react";
import { ToggleGroup, ToggleGroupItem } from "@semoss/ui/toggle-group";
import { Tooltip, TooltipContent, TooltipTrigger } from "@semoss/ui/tooltip";
import { MapControlPill } from "./map-control-pill";
import type { LensKind } from "./use-dependency-map-view";

/** The views, in the toggle's order, each named with a hint in its tooltip. */
const VIEWS: readonly {
	value: LensKind;
	label: string;
	hint: string;
	icon: LucideIcon;
}[] = [
	{
		value: "none",
		label: "All",
		hint: "The whole network",
		icon: Network,
	},
	{
		value: "explore",
		label: "Explore",
		hint: "Start from one item and traverse its links a level at a time",
		icon: Waypoints,
	},
	{
		value: "access",
		label: "User Access",
		hint: "What one person can use",
		icon: UserCheck,
	},
];

/** Props for {@link DependencyMapViewToggle}. */
interface DependencyMapViewToggleProps {
	/** The view shown */
	lens: LensKind;
	/** Picks a view */
	onLensChange: (lens: LensKind) => void;
}

/**
 * The map's view (All, Explore, User Access), on the canvas's top left as the
 * board draws it: the segmented track in a `control` pill. One view always shows,
 * so pressing the chosen one again keeps it.
 */
export const DependencyMapViewToggle = ({
	lens,
	onLensChange,
}: DependencyMapViewToggleProps) => (
	<MapControlPill className="p-0.5">
		<ToggleGroup
			spacing={0}
			aria-label="View"
			value={[lens]}
			onValueChange={([next]: string[]) => {
				if (next) {
					onLensChange(next as LensKind);
				}
			}}
		>
			{VIEWS.map(({ value, label, hint, icon: Icon }) => (
				<Tooltip key={value}>
					<TooltipTrigger render={<ToggleGroupItem value={value} />}>
						<Icon aria-hidden="true" />
						{label}
					</TooltipTrigger>
					<TooltipContent>
						<span className="font-medium">{label}</span>: {hint}
					</TooltipContent>
				</Tooltip>
			))}
		</ToggleGroup>
	</MapControlPill>
);
