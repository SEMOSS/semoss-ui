import { forwardRef, type HTMLAttributes } from "react";
import { cn } from "@/lib/utils";

/** Display heading for branded surfaces only; pages start at `H2`. */
export const H1 = forwardRef<
	HTMLHeadingElement,
	HTMLAttributes<HTMLHeadingElement>
>(({ className, ...props }, ref) => (
	<h1
		ref={ref}
		className={cn("text-6xl font-semibold tracking-tight", className)}
		{...props}
	/>
));
H1.displayName = "H1";

/** Page title: one per page. */
export const H2 = forwardRef<
	HTMLHeadingElement,
	HTMLAttributes<HTMLHeadingElement>
>(({ className, ...props }, ref) => (
	<h2
		ref={ref}
		className={cn("text-4xl font-semibold tracking-tight", className)}
		{...props}
	/>
));
H2.displayName = "H2";

/** Section heading within a page. */
export const H3 = forwardRef<
	HTMLHeadingElement,
	HTMLAttributes<HTMLHeadingElement>
>(({ className, ...props }, ref) => (
	<h3
		ref={ref}
		className={cn("text-xl font-semibold tracking-tight", className)}
		{...props}
	/>
));
H3.displayName = "H3";

/** Card or panel title. */
export const H4 = forwardRef<
	HTMLHeadingElement,
	HTMLAttributes<HTMLHeadingElement>
>(({ className, ...props }, ref) => (
	<h4
		ref={ref}
		className={cn("text-base font-semibold", className)}
		{...props}
	/>
));
H4.displayName = "H4";

/** Page description under the `H2`. */
export const Lead = forwardRef<
	HTMLParagraphElement,
	HTMLAttributes<HTMLParagraphElement>
>(({ className, ...props }, ref) => (
	<p
		ref={ref}
		className={cn("text-muted-foreground text-base font-normal", className)}
		{...props}
	/>
));
Lead.displayName = "Lead";

/** Body copy. */
export const P = forwardRef<
	HTMLParagraphElement,
	HTMLAttributes<HTMLParagraphElement>
>(({ className, ...props }, ref) => (
	<p ref={ref} className={cn("text-sm font-normal", className)} {...props} />
));
P.displayName = "P";

/** Emphasised standalone text, such as a figure or a short callout. */
export const Large = forwardRef<HTMLDivElement, HTMLAttributes<HTMLDivElement>>(
	({ className, ...props }, ref) => (
		<div
			ref={ref}
			className={cn("text-lg font-semibold", className)}
			{...props}
		/>
	),
);
Large.displayName = "Large";

/** Labels and control text. */
export const Small = forwardRef<
	HTMLParagraphElement,
	HTMLAttributes<HTMLParagraphElement>
>(({ className, ...props }, ref) => (
	<p
		ref={ref}
		className={cn("text-sm font-semibold", className)}
		{...props}
	/>
));
Small.displayName = "Small";

/**
 * Captions and metadata. Use on `card` or `popover`, never straight on the backdrop scene,
 * where 12px muted text loses contrast.
 */
export const Muted = forwardRef<
	HTMLSpanElement,
	HTMLAttributes<HTMLSpanElement>
>(({ className, ...props }, ref) => (
	<span
		ref={ref}
		className={cn("text-muted-foreground text-xs font-normal", className)}
		{...props}
	/>
));
Muted.displayName = "Muted";

/** Group label above a list or section of controls. */
export const Overline = forwardRef<
	HTMLSpanElement,
	HTMLAttributes<HTMLSpanElement>
>(({ className, ...props }, ref) => (
	<span
		ref={ref}
		className={cn(
			"text-muted-foreground text-xs font-semibold tracking-wider uppercase",
			className,
		)}
		{...props}
	/>
));
Overline.displayName = "Overline";

/** Code inside running text. */
export const InlineCode = forwardRef<HTMLElement, HTMLAttributes<HTMLElement>>(
	({ className, ...props }, ref) => (
		<code
			ref={ref}
			className={cn(
				"bg-muted text-foreground inline-flex items-center justify-center rounded-sm px-1 py-0.5 font-mono text-xs font-normal",
				className,
			)}
			{...props}
		/>
	),
);
InlineCode.displayName = "InlineCode";

/** A block of code on the same `muted` material as `InlineCode`, in both themes. */
export const MultilineCode = forwardRef<
	HTMLPreElement,
	HTMLAttributes<HTMLPreElement>
>(({ className, ...props }, ref) => (
	<pre
		ref={ref}
		className={cn(
			"bg-muted text-foreground flex flex-col items-start justify-center overflow-x-auto rounded-lg p-4 font-mono text-xs font-normal",
			className,
		)}
		{...props}
	/>
));
MultilineCode.displayName = "MultilineCode";

/** Bulleted list in body size. */
export const List = forwardRef<
	HTMLUListElement,
	HTMLAttributes<HTMLUListElement>
>(({ className, ...props }, ref) => (
	<ul
		ref={ref}
		className={cn(
			"text-foreground my-6 ms-6 inline-flex list-disc flex-col items-start gap-2 font-sans text-sm font-normal",
			className,
		)}
		{...props}
	/>
));
List.displayName = "List";

/** Quoted passage in body size. */
export const Quote = forwardRef<
	HTMLQuoteElement,
	HTMLAttributes<HTMLQuoteElement>
>(({ className, ...props }, ref) => (
	<blockquote
		ref={ref}
		className={cn(
			"border-border text-foreground ms-6 flex items-center gap-2 self-stretch border-s-2 text-sm italic",
			className,
		)}
		{...props}
	/>
));
Quote.displayName = "Quote";
