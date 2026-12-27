import { type InternalNode, Position, type XYPosition } from "@xyflow/react";

// a node's size as React Flow knows it: measured once drawn, otherwise the
// size it was given, so a link to a node that is off screen and not drawn
// still meets its border
const getNodeSize = (node: InternalNode) => ({
	width: node.measured?.width ?? node.width ?? node.initialWidth ?? 0,
	height: node.measured?.height ?? node.height ?? node.initialHeight ?? 0,
});

// this helper function returns the intersection point
// of the line between the center of the intersectionNode and the target node
const getNodeIntersection = (
	intersectionNode: InternalNode,
	targetNode: InternalNode,
) => {
	// https://math.stackexchange.com/questions/1724792/an-algorithm-for-finding-the-intersection-point-between-a-center-of-vision-and-a
	const { width: intersectionNodeWidth, height: intersectionNodeHeight } =
		getNodeSize(intersectionNode);
	const targetSize = getNodeSize(targetNode);
	const intersectionNodePosition =
		intersectionNode.internals.positionAbsolute;
	const targetPosition = targetNode.internals.positionAbsolute;

	const w = intersectionNodeWidth / 2;
	const h = intersectionNodeHeight / 2;

	const x2 = intersectionNodePosition.x + w;
	const y2 = intersectionNodePosition.y + h;
	const x1 = targetPosition.x + targetSize.width / 2;
	const y1 = targetPosition.y + targetSize.height / 2;

	// a node without a size, or one centered on the other, has no border to
	// meet: the line starts at its center
	if (w === 0 || h === 0 || (x1 === x2 && y1 === y2)) {
		return { x: x2, y: y2 };
	}

	const xx1 = (x1 - x2) / (2 * w) - (y1 - y2) / (2 * h);
	const yy1 = (x1 - x2) / (2 * w) + (y1 - y2) / (2 * h);
	const a = 1 / (Math.abs(xx1) + Math.abs(yy1));
	const xx3 = a * xx1;
	const yy3 = a * yy1;
	const x = w * (xx3 + yy3) + x2;
	const y = h * (-xx3 + yy3) + y2;

	return { x, y };
};

// returns the side of the node (top, right, bottom or left) the intersection point is on
const getEdgePosition = (node: InternalNode, intersectionPoint: XYPosition) => {
	const { width, height } = getNodeSize(node);
	const nx = Math.round(node.internals.positionAbsolute.x);
	const ny = Math.round(node.internals.positionAbsolute.y);
	const px = Math.round(intersectionPoint.x);
	const py = Math.round(intersectionPoint.y);

	if (px <= nx + 1) {
		return Position.Left;
	}
	if (px >= nx + width - 1) {
		return Position.Right;
	}
	if (py <= ny + 1) {
		return Position.Top;
	}
	if (py >= ny + height - 1) {
		return Position.Bottom;
	}

	return Position.Top;
};

// returns the parameters (sx, sy, tx, ty, sourcePos, targetPos) you need to create an edge
export const getEdgeParams = (source: InternalNode, target: InternalNode) => {
	const sourceIntersectionPoint = getNodeIntersection(source, target);
	const targetIntersectionPoint = getNodeIntersection(target, source);

	const sourcePos = getEdgePosition(source, sourceIntersectionPoint);
	const targetPos = getEdgePosition(target, targetIntersectionPoint);

	return {
		sx: sourceIntersectionPoint.x,
		sy: sourceIntersectionPoint.y,
		tx: targetIntersectionPoint.x,
		ty: targetIntersectionPoint.y,
		sourcePos,
		targetPos,
	};
};
