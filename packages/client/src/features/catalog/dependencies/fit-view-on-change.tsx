import {
	getViewportForBounds,
	type ReactFlowState,
	type Rect,
	useReactFlow,
	useStore,
} from "@xyflow/react";
import { useEffect, useRef } from "react";

/**
 * How the Ontology canvas fits what it shows: the share of the canvas left
 * around it, and the closest it zooms in, so a small graph is not blown up.
 */
export const FIT_VIEW_OPTIONS = { padding: 0.2, maxZoom: 1 } as const;

/** The furthest the Ontology canvas zooms out. */
export const MIN_ZOOM = 0.1;

/** How long the view takes to move when what it shows changes. */
const FIT_DURATION = 300;

/** Props for {@link FitViewOnChange}. */
interface FitViewOnChangeProps {
	/** The area every item shown covers, in canvas units */
	bounds: Rect;
	/** Runs once the canvas is first fitted, so its owner can show the items */
	onFirstFit: () => void;
}

const selectWidth = (state: ReactFlowState): number => state.width;
const selectHeight = (state: ReactFlowState): number => state.height;
/** React Flow ignores a view set before its pan and zoom are set up. */
const selectCanMove = (state: ReactFlowState): boolean =>
	state.panZoom !== null;

/**
 * Fits a React Flow canvas to the area its items cover whenever that area or
 * the canvas's size changes. The first fit is immediate, so the canvas opens
 * in place, and later ones move the view there. The area comes from the
 * caller, who placed the items, so the fit does not wait on React Flow
 * measuring them. Renders nothing; mount it inside `ReactFlow`.
 */
export const FitViewOnChange = ({
	bounds,
	onFirstFit,
}: FitViewOnChangeProps) => {
	const { setViewport } = useReactFlow();
	const canvasWidth = useStore(selectWidth);
	const canvasHeight = useStore(selectHeight);
	const canMove = useStore(selectCanMove);
	const { x, y, width, height } = bounds;
	const hasFittedRef = useRef(false);
	useEffect(() => {
		if (
			!canMove ||
			!canvasWidth ||
			!canvasHeight ||
			width <= 0 ||
			height <= 0
		) {
			return;
		}
		const viewport = getViewportForBounds(
			{ x, y, width, height },
			canvasWidth,
			canvasHeight,
			MIN_ZOOM,
			FIT_VIEW_OPTIONS.maxZoom,
			FIT_VIEW_OPTIONS.padding,
		);
		if (hasFittedRef.current) {
			void setViewport(viewport, { duration: FIT_DURATION });
			return;
		}
		hasFittedRef.current = true;
		void setViewport(viewport);
		onFirstFit();
	}, [
		setViewport,
		canMove,
		canvasWidth,
		canvasHeight,
		x,
		y,
		width,
		height,
		onFirstFit,
	]);
	return null;
};
