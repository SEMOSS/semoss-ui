import { cn } from "@semoss/ui/next";

// Outlook's preset category colors, as the swatches Outlook shows
const PRESETS = [
	"#e74856",
	"#f7630c",
	"#a0735b",
	"#fce100",
	"#4cb04e",
	"#2fb8a3",
	"#8a8f3c",
	"#2d7fe0",
	"#8764b8",
	"#c2185b",
	"#7a95b0",
	"#4a5d73",
	"#a0a0a0",
	"#6b6b6b",
	"#1f1f1f",
	"#a4262c",
	"#ca5010",
	"#6e4a2d",
	"#a58900",
	"#2e7d32",
	"#00695c",
	"#5c6020",
	"#0f4c91",
	"#5c2d91",
	"#8a1c4a",
];

function swatch(color: string): string | undefined {
	const n = /^preset(\d+)$/.exec(color)?.[1];
	return n === undefined ? undefined : PRESETS[Number(n)];
}

/** A category: Outlook's color dot (when known) and its name. */
export function CategoryChip({
	name,
	color = "",
	className,
}: {
	name: string;
	color?: string;
	className?: string;
}) {
	const dot = swatch(color);
	return (
		<span
			className={cn(
				"text-muted-foreground inline-flex min-w-0 items-center gap-1.5 text-xs",
				className,
			)}
		>
			<span
				aria-hidden="true"
				className="border-border size-2 shrink-0 rounded-full border"
				style={
					dot ? { backgroundColor: dot, borderColor: dot } : undefined
				}
			/>
			<span className="truncate">{name}</span>
		</span>
	);
}
