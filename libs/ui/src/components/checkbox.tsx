"use client";

import { Checkbox as CheckboxPrimitive } from "@base-ui/react/checkbox";
import { CheckIcon } from "lucide-react";
import { focusRing, invalidRing } from "@/lib/recipes";
import { cn } from "@/lib/utils";

/**
 * A checkbox on Base UI's `Checkbox`. The board's 16px box with a 4px (`rounded-sm`) corner:
 * `control` with an `input` border when off, `primary` with a 12px check when on, and a bar when
 * `indeterminate`.
 */
function Checkbox({ className, ...props }: CheckboxPrimitive.Root.Props) {
	return (
		<CheckboxPrimitive.Root
			data-slot="checkbox"
			className={cn(
				focusRing,
				invalidRing,
				"group/checkbox peer border-input bg-control text-primary-foreground group-has-[:focus-visible]/field-label:not-data-checked:border-input aria-invalid:aria-checked:border-primary data-checked:border-primary data-checked:bg-primary data-indeterminate:border-primary data-indeterminate:bg-primary group-has-[:focus-visible]/field-label:data-checked:border-primary relative flex size-4 shrink-0 cursor-pointer items-center justify-center rounded-sm border transition-shadow group-has-disabled/field:opacity-50 group-has-[:focus-visible]/field-label:ring-0 after:absolute after:-inset-x-3 after:-inset-y-2 data-disabled:cursor-not-allowed data-disabled:opacity-50 data-readonly:cursor-default",
				className,
			)}
			{...props}
		>
			<CheckboxPrimitive.Indicator
				data-slot="checkbox-indicator"
				className="grid place-content-center text-current transition-none"
			>
				<CheckIcon className="size-3 group-data-indeterminate/checkbox:hidden" />
				<span className="hidden h-0.5 w-2 rounded-full bg-current group-data-indeterminate/checkbox:block" />
			</CheckboxPrimitive.Indicator>
		</CheckboxPrimitive.Root>
	);
}

export { Checkbox };
