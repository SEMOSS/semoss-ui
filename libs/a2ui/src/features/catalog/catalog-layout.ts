/** Gap names a payload may use; every layout component takes the same ones. */
export const A2UI_GAP_SIZES = ["xs", "sm", "md", "lg"] as const;

/** One of {@link A2UI_GAP_SIZES}. */
export type A2uiGapSize = (typeof A2UI_GAP_SIZES)[number];

/** Gap utility per gap name, on the Tailwind spacing scale. */
export const GAP_CLASSES: Readonly<Record<A2uiGapSize, string>> = {
	xs: "gap-1.5",
	sm: "gap-2.5",
	md: "gap-3.5",
	lg: "gap-5",
};

/** Main-axis alignment utility per A2UI `justify` value. */
export const JUSTIFY_CLASSES: Readonly<Record<string, string>> = {
	start: "justify-start",
	center: "justify-center",
	end: "justify-end",
	spaceBetween: "justify-between",
	spaceAround: "justify-around",
	spaceEvenly: "justify-evenly",
	stretch: "justify-stretch",
};

/** Cross-axis alignment utility per A2UI `align` value. */
export const ALIGN_CLASSES: Readonly<Record<string, string>> = {
	start: "items-start",
	center: "items-center",
	end: "items-end",
	stretch: "items-stretch",
};
