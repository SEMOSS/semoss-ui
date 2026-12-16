import { cva, type VariantProps } from "class-variance-authority";
import { cn } from "@/lib/utils";

/**
 * The board's spinner sizes: `sm` 12px, `default` 16px, `lg` 24px, `xl` 32px. Inside a Button
 * the Button picks the size that matches its icon slot.
 */
const spinnerVariants = cva("shrink-0 animate-spin", {
	variants: {
		size: {
			sm: "size-3",
			default: "size-4",
			lg: "size-6",
			xl: "size-8",
		},
	},
	defaultVariants: {
		size: "default",
	},
});

/**
 * The board's loading ring: a 25% track with a quarter arc, both in `currentColor`, so it reads
 * `foreground` by default, `muted-foreground` inline with muted text, and `text-ring` for a running
 * state. It is a labelled `status`; pass `aria-hidden` where the parent already announces busy.
 */
function Spinner({
	className,
	size = "default",
	...props
}: Omit<React.ComponentProps<"svg">, "size"> &
	VariantProps<typeof spinnerVariants>) {
	return (
		<svg
			data-slot="spinner"
			data-size={size}
			role="status"
			aria-label="Loading"
			viewBox="0 0 16 16"
			fill="none"
			xmlns="http://www.w3.org/2000/svg"
			className={cn(spinnerVariants({ size }), className)}
			{...props}
		>
			<circle
				cx="8"
				cy="8"
				r="6"
				stroke="currentColor"
				strokeOpacity="0.25"
				strokeWidth="2"
			/>
			<path
				d="M14 8a6 6 0 0 0-6-6"
				stroke="currentColor"
				strokeWidth="2"
				strokeLinecap="round"
			/>
		</svg>
	);
}

export { Spinner, spinnerVariants };
