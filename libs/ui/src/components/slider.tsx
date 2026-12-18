import { Slider as SliderPrimitive } from "@base-ui/react/slider";
import { cn } from "@/lib/utils";

/**
 * A range slider on Base UI's `Slider`, drawing one thumb per value (two by default, so a bare
 * `<Slider />` is a range). The board's `muted` 4px track, `primary` range, and a 16px raised
 * thumb with an inset `border` ring that takes the 2px `ring`, set 2px off, on hover and focus.
 */
function Slider({
	className,
	defaultValue,
	value,
	min = 0,
	max = 100,
	...props
}: SliderPrimitive.Root.Props) {
	const _values = Array.isArray(value)
		? value
		: Array.isArray(defaultValue)
			? defaultValue
			: [min, max];

	return (
		<SliderPrimitive.Root
			className={cn(
				"data-horizontal:w-full data-vertical:h-full",
				className,
			)}
			data-slot="slider"
			defaultValue={defaultValue}
			value={value}
			min={min}
			max={max}
			thumbAlignment="edge"
			{...props}
		>
			<SliderPrimitive.Control
				data-slot="slider-control"
				className="relative flex h-4 w-full touch-none items-center select-none data-disabled:opacity-50 data-vertical:h-full data-vertical:min-h-40 data-vertical:w-4 data-vertical:flex-col"
			>
				<SliderPrimitive.Track
					data-slot="slider-track"
					className="bg-muted relative grow overflow-hidden rounded-full select-none data-horizontal:h-1 data-horizontal:w-full data-vertical:h-full data-vertical:w-1"
				>
					<SliderPrimitive.Indicator
						data-slot="slider-range"
						className="bg-primary rounded-full select-none data-horizontal:h-full data-vertical:w-full"
					/>
				</SliderPrimitive.Track>
				{Array.from({ length: _values.length }, (_, index) => (
					<SliderPrimitive.Thumb
						data-slot="slider-thumb"
						// biome-ignore lint/suspicious/noArrayIndexKey: thumbs are positional; Base UI identifies each by index
						key={index}
						className="bg-primary-foreground inset-ring-border hover:ring-ring hover:ring-offset-background focus-visible:ring-ring focus-visible:ring-offset-background has-[:focus-visible]:ring-ring has-[:focus-visible]:ring-offset-background dark:bg-foreground block size-4 shrink-0 rounded-full shadow-sm inset-ring transition-[color,box-shadow] select-none hover:ring-2 hover:ring-offset-2 focus-visible:ring-2 focus-visible:ring-offset-2 focus-visible:outline-hidden has-[:focus-visible]:ring-2 has-[:focus-visible]:ring-offset-2 data-disabled:pointer-events-none"
					/>
				))}
			</SliderPrimitive.Control>
		</SliderPrimitive.Root>
	);
}

export { Slider };
