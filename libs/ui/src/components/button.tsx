import { Button as ButtonPrimitive } from "@base-ui/react/button";
import { cva, type VariantProps } from "class-variance-authority";
import { Spinner } from "@/components/spinner";
import {
	focusRing,
	invalidRing,
	statusTint,
	statusTintHover,
} from "@/lib/recipes";
import { cn } from "@/lib/utils";

/**
 * The board's button classes: medium-weight pills with the offset focus ring and the invalid ring.
 * `secondary` is a flat grey tint (no edge, blur, or lift) that lifts to `accent` with an `edge` border on hover;
 * `destructive` is the status tint, not a fill, and takes its own focus ring (`destructive` border, 3px at 20%, 40% in
 * dark, no offset) so the blue ring never sits on red. Each size drops its inline padding one step when it holds an
 * icon; an inline-end icon (a chevron or arrow) reads at 70%.
 * Exported so links and Base UI `render` targets can look like a button.
 */
const buttonVariants = cva(
	[
		"group/button inline-flex shrink-0 cursor-pointer items-center justify-center rounded-full border border-transparent bg-clip-padding text-sm font-medium whitespace-nowrap transition-all select-none active:not-aria-[haspopup]:translate-y-px disabled:pointer-events-none disabled:opacity-50 *:data-[icon=inline-end]:opacity-70 [&_svg]:pointer-events-none [&_svg]:shrink-0 [&_svg:not([class*='size-'])]:size-4",
		focusRing,
		invalidRing,
	],
	{
		variants: {
			variant: {
				default:
					"bg-primary text-primary-foreground hover:bg-primary/90",
				secondary:
					"bg-secondary text-secondary-foreground hover:border-edge hover:bg-accent aria-expanded:border-edge aria-expanded:bg-accent",
				outline:
					"border-border text-foreground hover:bg-accent aria-expanded:bg-accent bg-transparent",
				ghost: "text-foreground hover:bg-accent aria-expanded:bg-accent",
				destructive: [
					statusTint.destructive,
					statusTintHover.destructive,
					"focus-visible:border-destructive focus-visible:ring-destructive/20 dark:focus-visible:ring-destructive/40 focus-visible:ring-3 focus-visible:ring-offset-0",
				],
				link: "text-foreground underline-offset-4 hover:underline",
			},
			size: {
				xs: "h-6 gap-1 px-2 text-xs has-data-icon:px-1.5 [&_svg:not([class*='size-'])]:size-3",
				sm: "h-7 gap-1 px-2.5 text-xs has-data-icon:px-2 [&_svg:not([class*='size-'])]:size-3.5",
				default: "h-8 gap-1.5 px-3 has-data-icon:px-2.5",
				lg: "h-9 gap-1.5 px-4 has-data-icon:px-3",
				"icon-xs": "size-6 [&_svg:not([class*='size-'])]:size-3",
				"icon-sm": "size-7 [&_svg:not([class*='size-'])]:size-3.5",
				icon: "size-8",
				"icon-lg": "size-9",
			},
		},
		compoundVariants: [
			{ variant: "link", class: "px-1 has-data-icon:px-1" },
		],
		defaultVariants: {
			variant: "default",
			size: "default",
		},
	},
);

/** The spinner size that fills each button size's icon slot (12, 14, or 16px). */
const spinnerSlot: Record<string, string> = {
	xs: "size-3",
	"icon-xs": "size-3",
	sm: "size-3.5",
	"icon-sm": "size-3.5",
};

/** What `Button` takes on top of Base UI's button props. */
type ButtonProps = ButtonPrimitive.Props &
	VariantProps<typeof buttonVariants> & {
		/**
		 * Shows a spinner in the inline-start icon slot (replacing an icon there, or the icon of an
		 * icon button), sets `aria-busy`, and disables the button so clicks are blocked.
		 */
		loading?: boolean;
	};

/** The board's pill button on Base UI's `Button`; use `render` to draw it as a link or other element. */
function Button({
	className,
	variant = "default",
	size = "default",
	loading = false,
	disabled,
	children,
	...props
}: ButtonProps) {
	const iconOnly = typeof size === "string" && size.startsWith("icon");
	return (
		<ButtonPrimitive
			data-slot="button"
			data-variant={variant}
			data-size={size}
			data-loading={loading || undefined}
			aria-busy={loading || undefined}
			disabled={disabled || loading}
			className={cn(
				buttonVariants({ variant, size }),
				loading &&
					(iconOnly
						? "[&>svg:not([data-slot=spinner])]:hidden"
						: "[&>[data-icon=inline-start]:not([data-slot=spinner])]:hidden"),
				className,
			)}
			{...props}
		>
			{loading && (
				<Spinner
					data-icon="inline-start"
					aria-hidden="true"
					className={spinnerSlot[size ?? "default"] ?? "size-4"}
				/>
			)}
			{children}
		</ButtonPrimitive>
	);
}

export type { ButtonProps };
export { Button, buttonVariants };
