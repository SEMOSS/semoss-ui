import { type ReactNode, useEffect, useRef, useState } from "react";
import { cn } from "@semoss/ui/utils";

/** The size every mock is drawn at, in CSS pixels, before it is scaled to fit. */
const MOCK_WIDTH = 1280;
const MOCK_HEIGHT = 720;

/** Props for {@link ThemeEditorMockFrame}. */
export interface ThemeEditorMockFrameProps {
	className?: string;
	/** The mock, drawn at the design size. */
	children: ReactNode;
}

/**
 * Draw a mock at a desktop size and scale it to this frame's width, keeping its aspect, so a tile,
 * the side preview and the full-window view all show the same layout. The mock is `inert`: it is a
 * picture, never a working app.
 */
export const ThemeEditorMockFrame = ({
	className,
	children,
}: ThemeEditorMockFrameProps) => {
	const ref = useRef<HTMLDivElement>(null);
	const [scale, setScale] = useState(0);

	// the frame's width comes from the layout, which only a ResizeObserver reports
	useEffect(() => {
		const element = ref.current;
		if (!element) return;
		const observer = new ResizeObserver(([entry]) => {
			const { width, height } = entry.contentRect;
			setScale(
				Math.min(
					width / MOCK_WIDTH,
					height ? height / MOCK_HEIGHT : Number.POSITIVE_INFINITY,
				),
			);
		});
		observer.observe(element);
		return () => observer.disconnect();
	}, []);

	return (
		<div
			ref={ref}
			data-slot="theme-editor-mock-frame"
			className={cn(
				"relative flex aspect-video items-center justify-center overflow-hidden",
				className,
			)}
		>
			<div
				inert
				className="shrink-0 origin-center"
				style={{
					width: MOCK_WIDTH,
					height: MOCK_HEIGHT,
					transform: `scale(${scale})`,
				}}
			>
				{children}
			</div>
		</div>
	);
};
