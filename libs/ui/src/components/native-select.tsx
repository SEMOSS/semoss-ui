import { ChevronDownIcon } from "lucide-react";
import type * as React from "react";
import { fieldShell } from "@/lib/recipes";
import { cn } from "@/lib/utils";

/** Props for `NativeSelect`: native `<select>` props, with `size` taken over for the two heights. */
type NativeSelectProps = Omit<React.ComponentProps<"select">, "size"> & {
	size?: "sm" | "default";
};

/**
 * A browser `<select>` dressed as the board's field shell (h-8 pill, `sm` h-7; `control` fill, `input`
 * border) with a `muted-foreground` chevron. For cases where the OS picker is wanted, such as
 * mobile; otherwise use `Select`. `className` lands on the wrapper so width utilities size the
 * whole control. Disabled dims the select and its chevron to 50% once each, not the wrapper too.
 */
function NativeSelect({
	className,
	size = "default",
	...props
}: NativeSelectProps) {
	return (
		<div
			className={cn("group/native-select relative w-fit", className)}
			data-slot="native-select-wrapper"
			data-size={size}
		>
			<select
				data-slot="native-select"
				data-size={size}
				className={cn(
					fieldShell,
					"selection:bg-primary selection:text-primary-foreground h-8 w-full min-w-0 appearance-none rounded-full py-1 ps-3 pe-8 text-sm select-none disabled:pointer-events-none data-[size=sm]:h-7",
				)}
				{...props}
			/>
			<ChevronDownIcon
				className="text-muted-foreground pointer-events-none absolute end-2 top-1/2 size-4 -translate-y-1/2 select-none group-has-[select:disabled]/native-select:opacity-50"
				aria-hidden="true"
				data-slot="native-select-icon"
			/>
		</div>
	);
}

/**
 * An `<option>` of a `NativeSelect`. The OS draws the list, so it takes the opaque `popover`
 * colors rather than the translucent fill, which the picker cannot show.
 */
function NativeSelectOption({
	className,
	...props
}: React.ComponentProps<"option">) {
	return (
		<option
			data-slot="native-select-option"
			className={cn("bg-popover text-popover-foreground", className)}
			{...props}
		/>
	);
}

/** An `<optgroup>` of a `NativeSelect`, in the same opaque `popover` colors as its options. */
function NativeSelectOptGroup({
	className,
	...props
}: React.ComponentProps<"optgroup">) {
	return (
		<optgroup
			data-slot="native-select-optgroup"
			className={cn("bg-popover text-popover-foreground", className)}
			{...props}
		/>
	);
}

export { NativeSelect, NativeSelectOptGroup, NativeSelectOption };
