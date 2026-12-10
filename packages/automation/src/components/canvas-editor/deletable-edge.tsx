import type { Edge, EdgeProps } from "@xyflow/react";
import { X } from "lucide-react";
import { FlowButton, FlowEdge, type FlowEdgeData } from "@semoss/ui/flow";
import { cn } from "@semoss/ui/utils";

export interface DeletableEdgeData extends FlowEdgeData {
	onDelete?: (edgeId: string) => void;
	readOnly?: boolean;
	hovered?: boolean;
	/** This edge's position among its source's other outgoing edges, so fanned-out
	 * branch/jev routes bend at different X positions instead of stacking on one line. */
	laneIndex?: number;
	laneCount?: number;
}

/**
 * The kit's `FlowEdge` as a smooth-step route, stroked by its `status` and `onPath` data, with
 * a remove button at its midpoint while the edge is hovered or selected.
 */
export function DeletableEdge({
	id,
	sourceX,
	targetX,
	data,
	selected,
	...props
}: EdgeProps<Edge<DeletableEdgeData>>) {
	const laneCount = data?.laneCount ?? 1;
	const laneIndex = data?.laneIndex ?? 0;
	let centerX: number | undefined;
	if (laneCount > 1) {
		const gap = targetX - sourceX;
		const spread = Math.min(28, Math.abs(gap) / (laneCount + 1));
		centerX =
			sourceX + gap / 2 + (laneIndex - (laneCount - 1) / 2) * spread;
	}

	return (
		<FlowEdge
			{...props}
			id={id}
			sourceX={sourceX}
			targetX={targetX}
			data={data}
			selected={selected}
			pathType="smoothstep"
			pathOptions={centerX !== undefined ? { centerX } : undefined}
		>
			{!data?.readOnly && (
				<FlowButton
					size="xs"
					aria-label="Remove connection"
					className={cn(
						"hover:border-destructive/50 hover:text-destructive transition-opacity focus-visible:opacity-100",
						data?.hovered || selected ? "opacity-100" : "opacity-0",
					)}
					onClick={() => data?.onDelete?.(id)}
				>
					<X aria-hidden />
				</FlowButton>
			)}
		</FlowEdge>
	);
}
