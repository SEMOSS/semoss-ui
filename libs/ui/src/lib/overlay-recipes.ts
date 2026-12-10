/**
 * Class recipes shared by the modal overlays (Dialog, Alert Dialog, Sheet). Internal, as
 * `recipes.ts`: the scrim and the centred popup are defined once so every modal opens alike.
 */

/** The board's flat `scrim` behind a modal: no blur, so the glass popup reads on top; fades in and out. */
export const scrimBackdrop =
	"bg-scrim fixed inset-0 isolate z-50 transition-opacity duration-150 data-ending-style:opacity-0 data-starting-style:opacity-0";

/**
 * A modal popup centred in the viewport, `rounded-3xl`, kept 16px off the edges on narrow screens,
 * scaling from 95% as it opens and closes. Pair it with `overlaySurface`.
 */
export const centeredPopup =
	"fixed top-1/2 left-1/2 z-50 flex w-full max-w-[calc(100%-2rem)] -translate-x-1/2 -translate-y-1/2 flex-col rounded-3xl text-sm outline-none transition-[opacity,scale] duration-150 data-ending-style:scale-95 data-ending-style:opacity-0 data-starting-style:scale-95 data-starting-style:opacity-0";
