"use client";

import { Switch as SwitchPrimitive } from "@base-ui/react/switch";
import { focusRing, invalidRing } from "@/lib/recipes";
import { cn } from "@/lib/utils";

/**
 * An on/off switch on Base UI's `Switch`. `default` is the board's 36×20 track with a 16px thumb,
 * `sm` a 28×16 track with a 12px thumb for dense rows: `muted` off and `primary` on. The default
 * off track takes an inset `input` ring so it reads on a translucent surface; the `sm` off track
 * and every on track keep the lighter `border` hairline, as on the board.
 */
function Switch({
	className,
	size = "default",
	...props
}: SwitchPrimitive.Root.Props & {
	size?: "sm" | "default";
}) {
	return (
		<SwitchPrimitive.Root
			data-slot="switch"
			data-size={size}
			className={cn(
				focusRing,
				invalidRing,
				"peer group/switch bg-muted inset-ring-border data-checked:bg-primary data-[size=default]:data-unchecked:inset-ring-input relative inline-flex shrink-0 cursor-pointer items-center rounded-full inset-ring transition-all group-has-[:focus-visible]/field-label:ring-0 after:absolute after:-inset-x-3 after:-inset-y-2 data-disabled:cursor-not-allowed data-disabled:opacity-50 data-readonly:cursor-default data-[size=default]:h-5 data-[size=default]:w-9 data-[size=sm]:h-4 data-[size=sm]:w-7",
				className,
			)}
			{...props}
		>
			<SwitchPrimitive.Thumb
				data-slot="switch-thumb"
				className="bg-primary-foreground dark:data-unchecked:bg-foreground pointer-events-none block translate-x-0.5 rounded-full shadow-sm ring-0 transition-transform group-data-[size=default]/switch:size-4 group-data-[size=sm]/switch:size-3 group-data-[size=default]/switch:data-checked:translate-x-4.5 group-data-[size=sm]/switch:data-checked:translate-x-3.5"
			/>
		</SwitchPrimitive.Root>
	);
}

export { Switch };
