import { Maximize2, Minimize2 } from "lucide-react";
import { Button } from "@semoss/ui/button";
import { MapTooltip } from "./map-tooltip";

/** Props for {@link ExpandCanvasButton}. */
interface ExpandCanvasButtonProps {
	/** Whether the graph fills the window */
	isExpanded: boolean;
	/** Expands or collapses the graph */
	onToggle: () => void;
	/**
	 * Whether it sits in a glass control pill, where it is a ghost 32px
	 * button, rather than among outlined toolbar buttons
	 */
	isInPill?: boolean;
}

/**
 * Expand or Collapse for a dependency graph's toolbar, an icon button named in
 * its tooltip. The admin Ontology and the Ontology tab share it.
 */
export const ExpandCanvasButton = ({
	isExpanded,
	onToggle,
	isInPill = false,
}: ExpandCanvasButtonProps) => (
	<MapTooltip label={isExpanded ? "Collapse" : "Expand"}>
		<Button
			type="button"
			size={isInPill ? "icon" : "icon-sm"}
			variant={isInPill ? "ghost" : "outline"}
			aria-label={
				isExpanded ? "Collapse the ontology" : "Expand the ontology"
			}
			onClick={onToggle}
		>
			{isExpanded ? (
				<Minimize2 aria-hidden="true" />
			) : (
				<Maximize2 aria-hidden="true" />
			)}
		</Button>
	</MapTooltip>
);
