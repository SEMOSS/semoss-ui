import { mergeProps } from "@base-ui/react/merge-props";
import { useRender } from "@base-ui/react/use-render";
import { ChevronRightIcon, MoreHorizontalIcon } from "lucide-react";
import type * as React from "react";
import { cn } from "@/lib/utils";

/** The trail of links to the current page, labelled for assistive tech. */
function Breadcrumb({ className, ...props }: React.ComponentProps<"nav">) {
	return (
		<nav
			aria-label="breadcrumb"
			data-slot="breadcrumb"
			className={cn(className)}
			{...props}
		/>
	);
}

/** The trail's row: `text-sm muted-foreground`, `gap-1.5` at every width (the board does not widen it), wrapping on narrow screens. */
function BreadcrumbList({ className, ...props }: React.ComponentProps<"ol">) {
	return (
		<ol
			data-slot="breadcrumb-list"
			className={cn(
				"text-muted-foreground flex flex-wrap items-center gap-1.5 text-sm wrap-break-word",
				className,
			)}
			{...props}
		/>
	);
}

/** One step of the trail: a link or the current page. */
function BreadcrumbItem({ className, ...props }: React.ComponentProps<"li">) {
	return (
		<li
			data-slot="breadcrumb-item"
			className={cn("inline-flex items-center gap-1.5", className)}
			{...props}
		/>
	);
}

/**
 * A link to an ancestor page, brightening to `foreground` on hover. Rendered with `useRender`, so
 * `render={<RouterLink to="…" />}` swaps the anchor for a router link.
 */
function BreadcrumbLink({
	className,
	render,
	...props
}: useRender.ComponentProps<"a">) {
	return useRender({
		defaultTagName: "a",
		props: mergeProps<"a">(
			{
				className: cn(
					"hover:text-foreground focus-visible:ring-ring focus-visible:ring-offset-background rounded-sm transition-colors outline-none focus-visible:ring-2 focus-visible:ring-offset-2",
					className,
				),
			},
			props,
		),
		render,
		state: {
			slot: "breadcrumb-link",
		},
	});
}

/**
 * The current page: `foreground`, `font-medium`, marked `aria-current="page"`. Upstream's
 * `role="link"` on a non-focusable span is dropped: it announced a link nobody can reach.
 */
function BreadcrumbPage({ className, ...props }: React.ComponentProps<"span">) {
	return (
		<span
			data-slot="breadcrumb-page"
			aria-current="page"
			className={cn("text-foreground font-medium", className)}
			{...props}
		/>
	);
}

/** The chevron between steps, in the list's `muted-foreground`; flips in right-to-left layouts. */
function BreadcrumbSeparator({
	children,
	className,
	...props
}: React.ComponentProps<"li">) {
	return (
		<li
			data-slot="breadcrumb-separator"
			role="presentation"
			aria-hidden="true"
			className={cn("[&>svg]:size-3.5", className)}
			{...props}
		>
			{children ?? <ChevronRightIcon className="rtl:-scale-x-100" />}
		</li>
	);
}

/** Stands in for collapsed steps (a 24px-wide slot), for example as a menu trigger. */
function BreadcrumbEllipsis({
	className,
	...props
}: React.ComponentProps<"span">) {
	return (
		<span
			data-slot="breadcrumb-ellipsis"
			role="presentation"
			aria-hidden="true"
			className={cn(
				"flex h-5 w-6 items-center justify-center [&>svg]:size-4",
				className,
			)}
			{...props}
		>
			<MoreHorizontalIcon />
			<span className="sr-only">More</span>
		</span>
	);
}

export {
	Breadcrumb,
	BreadcrumbEllipsis,
	BreadcrumbItem,
	BreadcrumbLink,
	BreadcrumbList,
	BreadcrumbPage,
	BreadcrumbSeparator,
};
