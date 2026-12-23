import type { FlowTone } from "@semoss/ui/flow";

/**
 * The step icon tile's fill and icon colour per chart tone: the tone at 15% behind the tone's
 * colour, as the kit's `FlowNode` draws it. The kit keeps its map internal, so the add-step menu
 * and the inspector header spell it out here; every class is literal so Tailwind finds it.
 */
const STEP_TONE_TILE: Record<FlowTone, string> = {
	"chart-1": "bg-chart-1/15 text-chart-1",
	"chart-2": "bg-chart-2/15 text-chart-2",
	"chart-3": "bg-chart-3/15 text-chart-3",
	"chart-4": "bg-chart-4/15 text-chart-4",
	"chart-5": "bg-chart-5/15 text-chart-5",
	"chart-6": "bg-chart-6/15 text-chart-6",
	"chart-7": "bg-chart-7/15 text-chart-7",
	"chart-8": "bg-chart-8/15 text-chart-8",
	"chart-9": "bg-chart-9/15 text-chart-9",
	"chart-10": "bg-chart-10/15 text-chart-10",
	"chart-11": "bg-chart-11/15 text-chart-11",
	"chart-12": "bg-chart-12/15 text-chart-12",
	"chart-13": "bg-chart-13/15 text-chart-13",
};

/** The tile classes for a step's tone; muted when the step has none. */
export function stepToneTile(tone: FlowTone | undefined): string {
	return tone ? STEP_TONE_TILE[tone] : "bg-muted text-muted-foreground";
}
