import { type EdgeProps, useInternalNode } from "@xyflow/react";
import type React from "react";
import { FlowEdge } from "@semoss/ui/flow";
import { getEdgeParams } from "./utility";

/**
 * A link between two tables, drawn border to border instead of from a handle,
 * so it meets the card whichever way the tables sit. The stroke and arrowhead
 * come from {@link FlowEdge}; this edge only works out where it starts and
 * ends. Returns nothing until both tables are known to React Flow.
 */
export const FloatingEdge: React.FC<EdgeProps> = ({
	id,
	source,
	target,
	selected,
	style,
}) => {
	const sourceNode = useInternalNode(source);
	const targetNode = useInternalNode(target);

	if (!sourceNode || !targetNode) {
		return null;
	}

	const { sx, sy, tx, ty, sourcePos, targetPos } = getEdgeParams(
		sourceNode,
		targetNode,
	);

	return (
		<FlowEdge
			id={id}
			source={source}
			target={target}
			sourceX={sx}
			sourceY={sy}
			sourcePosition={sourcePos}
			targetX={tx}
			targetY={ty}
			targetPosition={targetPos}
			selected={selected}
			pathType="smoothstep"
			style={style}
		/>
	);
};
