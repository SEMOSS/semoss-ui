import { Radio as RadioPrimitive } from "@base-ui/react/radio";
import { RadioGroup as RadioGroupPrimitive } from "@base-ui/react/radio-group";
import { focusRing, invalidRing } from "@/lib/recipes";
import { cn } from "@/lib/utils";

/** A single-choice group on Base UI's `RadioGroup`; stacks its items 12px apart. */
function RadioGroup({ className, ...props }: RadioGroupPrimitive.Props) {
	return (
		<RadioGroupPrimitive
			data-slot="radio-group"
			className={cn("grid w-full gap-3", className)}
			{...props}
		/>
	);
}

/**
 * One option of a `RadioGroup`, on Base UI's `Radio`. The board's 16px `control` circle; selected
 * takes the `primary` border and an 8px `primary` dot rather than a filled disc.
 */
function RadioGroupItem({ className, ...props }: RadioPrimitive.Root.Props) {
	return (
		<RadioPrimitive.Root
			data-slot="radio-group-item"
			className={cn(
				focusRing,
				invalidRing,
				"group/radio-group-item peer border-input bg-control group-has-[:focus-visible]/field-label:not-data-checked:border-input aria-invalid:aria-checked:border-primary data-checked:border-primary group-has-[:focus-visible]/field-label:data-checked:border-primary relative flex aspect-square size-4 shrink-0 cursor-pointer items-center justify-center rounded-full border transition-[color,box-shadow,border-color] group-has-[:focus-visible]/field-label:ring-0 after:absolute after:-inset-x-3 after:-inset-y-2 data-disabled:cursor-not-allowed data-disabled:opacity-50 data-readonly:cursor-default",
				className,
			)}
			{...props}
		>
			<RadioPrimitive.Indicator
				data-slot="radio-group-indicator"
				className="flex items-center justify-center"
			>
				<span className="bg-primary size-2 rounded-full" />
			</RadioPrimitive.Indicator>
		</RadioPrimitive.Root>
	);
}

export { RadioGroup, RadioGroupItem };
