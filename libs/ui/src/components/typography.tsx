import { forwardRef, type HTMLAttributes } from "react";
import { cn } from "@/lib/utils";

/** Display heading for branded surfaces only (`text-5xl`, 48/48, 600, tight tracking); pages start at `H2`. */
export const H1 = forwardRef<
	HTMLHeadingElement,
	HTMLAttributes<HTMLHeadingElement>
>(({ className, ...props }, ref) => (
	<h1
		ref={ref}
		data-slot="typography-h1"
		className={cn("text-5xl font-semibold tracking-tight", className)}
		{...props}
	/>
));
H1.displayName = "H1";

/** Page title, one per page: `text-3xl` (30/36) 600, tight tracking. */
export const H2 = forwardRef<
	HTMLHeadingElement,
	HTMLAttributes<HTMLHeadingElement>
>(({ className, ...props }, ref) => (
	<h2
		ref={ref}
		data-slot="typography-h2"
		className={cn("text-3xl font-semibold tracking-tight", className)}
		{...props}
	/>
));
H2.displayName = "H2";

/** Section heading within a page: `text-xl` 600, tight tracking. */
export const H3 = forwardRef<
	HTMLHeadingElement,
	HTMLAttributes<HTMLHeadingElement>
>(({ className, ...props }, ref) => (
	<h3
		ref={ref}
		data-slot="typography-h3"
		className={cn("text-xl font-semibold tracking-tight", className)}
		{...props}
	/>
));
H3.displayName = "H3";

/** Card or panel title: `text-base` 500, no tracking (600 is for H1 to H3 only). */
export const H4 = forwardRef<
	HTMLHeadingElement,
	HTMLAttributes<HTMLHeadingElement>
>(({ className, ...props }, ref) => (
	<h4
		ref={ref}
		data-slot="typography-h4"
		className={cn("text-base font-medium", className)}
		{...props}
	/>
));
H4.displayName = "H4";

/** Page description under the `H2`: `text-base` 400 in `muted-foreground`. */
export const Lead = forwardRef<
	HTMLParagraphElement,
	HTMLAttributes<HTMLParagraphElement>
>(({ className, ...props }, ref) => (
	<p
		ref={ref}
		data-slot="typography-lead"
		className={cn("text-muted-foreground text-base font-normal", className)}
		{...props}
	/>
));
Lead.displayName = "Lead";

/** Body copy: `text-sm` 400. */
export const P = forwardRef<
	HTMLParagraphElement,
	HTMLAttributes<HTMLParagraphElement>
>(({ className, ...props }, ref) => (
	<p
		ref={ref}
		data-slot="typography-p"
		className={cn("text-sm font-normal", className)}
		{...props}
	/>
));
P.displayName = "P";

/** Emphasised standalone text, such as a short callout: `text-lg` 500. */
export const Large = forwardRef<HTMLDivElement, HTMLAttributes<HTMLDivElement>>(
	({ className, ...props }, ref) => (
		<div
			ref={ref}
			data-slot="typography-large"
			className={cn("text-lg font-medium", className)}
			{...props}
		/>
	),
);
Large.displayName = "Large";

/** Labels and control text: `text-sm` 500. */
export const Small = forwardRef<
	HTMLParagraphElement,
	HTMLAttributes<HTMLParagraphElement>
>(({ className, ...props }, ref) => (
	<p
		ref={ref}
		data-slot="typography-small"
		className={cn("text-sm font-medium", className)}
		{...props}
	/>
));
Small.displayName = "Small";

/**
 * Captions and metadata: `text-xs` 400 in `muted-foreground`. Use on `card` or `popover`, never straight on the backdrop scene,
 * where muted `text-xs` loses contrast.
 */
export const Muted = forwardRef<
	HTMLSpanElement,
	HTMLAttributes<HTMLSpanElement>
>(({ className, ...props }, ref) => (
	<span
		ref={ref}
		data-slot="typography-muted"
		className={cn("text-muted-foreground text-xs font-normal", className)}
		{...props}
	/>
));
Muted.displayName = "Muted";

/** Group label above a list or section of controls: `text-xs` 500, 0.05em tracking, uppercase. */
export const Overline = forwardRef<
	HTMLSpanElement,
	HTMLAttributes<HTMLSpanElement>
>(({ className, ...props }, ref) => (
	<span
		ref={ref}
		data-slot="typography-overline"
		className={cn(
			"text-muted-foreground text-xs font-medium tracking-wider uppercase",
			className,
		)}
		{...props}
	/>
));
Overline.displayName = "Overline";

/** Code inside running text: `text-xs` mono on `muted`, `rounded-md`, `px-1.5 py-0.5`. */
export const InlineCode = forwardRef<HTMLElement, HTMLAttributes<HTMLElement>>(
	({ className, ...props }, ref) => (
		<code
			ref={ref}
			data-slot="typography-inline-code"
			className={cn(
				"bg-muted text-foreground inline-flex items-center justify-center rounded-md px-1.5 py-0.5 font-mono text-xs font-normal",
				className,
			)}
			{...props}
		/>
	),
);
InlineCode.displayName = "InlineCode";

/**
 * A block of code on the same `muted` material as `InlineCode`, in both themes: `text-xs` mono
 * on a `leading-5` line, `rounded-xl`, `px-2.5 py-1.5`.
 */
export const MultilineCode = forwardRef<
	HTMLPreElement,
	HTMLAttributes<HTMLPreElement>
>(({ className, ...props }, ref) => (
	<pre
		ref={ref}
		data-slot="typography-multiline-code"
		className={cn(
			"bg-muted text-foreground flex flex-col items-start justify-center overflow-x-auto rounded-xl px-2.5 py-1.5 font-mono text-xs/5 font-normal",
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
		data-slot="typography-list"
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
		data-slot="typography-quote"
		className={cn(
			"border-border text-foreground ms-6 flex items-center gap-2 self-stretch border-s-2 text-sm italic",
			className,
		)}
		{...props}
	/>
));
Quote.displayName = "Quote";
