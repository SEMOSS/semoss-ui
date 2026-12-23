import { Badge } from "@semoss/ui/badge";
import { cn } from "@semoss/ui/utils";

// Outlook's 25 preset category colors (`preset0`…`preset24`) as the nearest chart tone. The
// second 12 are darker shades of the first, so they share a tone; the name tells them apart.
const PRESET_TONES = [
	"bg-chart-12", // red
	"bg-chart-2", // orange
	"bg-chart-11", // brown
	"bg-chart-4", // yellow
	"bg-chart-6", // green
	"bg-chart-3", // teal
	"bg-chart-10", // olive
	"bg-chart-1", // blue
	"bg-chart-7", // purple
	"bg-chart-8", // cranberry
	"bg-chart-13", // steel
	"bg-chart-13", // dark steel
	"bg-muted-foreground", // gray
	"bg-muted-foreground", // dark gray
	"bg-foreground", // black
	"bg-chart-12", // dark red
	"bg-chart-2", // dark orange
	"bg-chart-11", // dark brown
	"bg-chart-4", // dark yellow
	"bg-chart-6", // dark green
	"bg-chart-3", // dark teal
	"bg-chart-10", // dark olive
	"bg-chart-1", // dark blue
	"bg-chart-5", // dark purple
	"bg-chart-8", // dark cranberry
];

function swatch(color: string): string | undefined {
	const n = /^preset(\d+)$/.exec(color)?.[1];
	return n === undefined ? undefined : PRESET_TONES[Number(n)];
}

/**
 * An Outlook category as a `tag` Badge: a swatch in the chart tone nearest Outlook's preset color
 * (an outlined dot when the color is unknown), then the name.
 */
export function CategoryChip({
	name,
	color = "",
	className,
}: {
	name: string;
	/** Outlook's preset id, such as `preset4`. */
	color?: string;
	className?: string;
}) {
	const tone = swatch(color);
	return (
		<Badge variant="tag" className={cn("max-w-full min-w-0", className)}>
			<span
				aria-hidden="true"
				className={cn(
					"size-1.5 shrink-0 rounded-xs",
					tone ?? "border-muted-foreground border",
				)}
			/>
			<span className="truncate">{name}</span>
		</Badge>
	);
}
