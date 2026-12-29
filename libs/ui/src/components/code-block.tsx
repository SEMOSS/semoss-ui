"use client";

import { cva, type VariantProps } from "class-variance-authority";
import { CheckIcon, CopyIcon } from "lucide-react";
import * as React from "react";
import { Button } from "@/components/button";
import { surfaceVariants } from "@/components/surface";
import { cn } from "@/lib/utils";

/**
 * Class recipe for `CodeBlock`: the board's `card` frame, `rounded-2xl`, over a `muted` body of
 * 12/20 mono. `destructive` keeps the frame and turns its edge (`destructive/30`), header, and
 * text `destructive`, for error output.
 */
const codeBlockVariants = cva(
	cn(
		surfaceVariants({ material: "card" }),
		"group/code-block has-[>[data-slot=code-block-content]:focus-visible]:border-ring has-[>[data-slot=code-block-content]:focus-visible]:ring-ring has-[>[data-slot=code-block-content]:focus-visible]:ring-offset-background relative flex w-full min-w-0 flex-col overflow-hidden rounded-2xl text-xs has-[>[data-slot=code-block-content]:focus-visible]:ring-2 has-[>[data-slot=code-block-content]:focus-visible]:ring-offset-2",
	),
	{
		variants: {
			variant: {
				default: "",
				destructive: "border-destructive/30 text-destructive",
			},
		},
		defaultVariants: {
			variant: "default",
		},
	},
);

/**
 * A framed block of code with an optional header, actions, and footer. Content is plain text or
 * caller-rendered nodes (e.g. `Code`, which highlights with Shiki); it does no highlighting of its
 * own. `size="sm"` tightens the padding.
 */
function CodeBlock({
	className,
	variant = "default",
	size = "default",
	...props
}: React.ComponentProps<"div"> &
	VariantProps<typeof codeBlockVariants> & { size?: "default" | "sm" }) {
	return (
		<div
			data-slot="code-block"
			data-variant={variant}
			data-size={size}
			className={cn(codeBlockVariants({ variant }), className)}
			{...props}
		/>
	);
}

/** The block's top bar over a `border` rule: title or language at the start, actions at the end. */
function CodeBlockHeader({ className, ...props }: React.ComponentProps<"div">) {
	return (
		<div
			data-slot="code-block-header"
			className={cn(
				"border-border text-foreground group-data-[variant=destructive]/code-block:text-destructive flex min-h-8 min-w-0 shrink-0 items-center gap-2 border-b py-1.5 ps-3 pe-1.5 group-data-[size=sm]/code-block:py-1 group-data-[size=sm]/code-block:ps-2.5 group-data-[size=sm]/code-block:pe-1 *:has-[>[data-slot=code-block-title]]:min-w-0",
				className,
			)}
			{...props}
		/>
	);
}

/** The block's file name or language label: 12px `font-medium` sans, with an optional leading icon. */
function CodeBlockTitle({ className, ...props }: React.ComponentProps<"div">) {
	return (
		<div
			data-slot="code-block-title"
			className={cn(
				"text-foreground group-data-[variant=destructive]/code-block:text-destructive min-w-0 truncate font-sans text-xs font-medium [&_svg]:pointer-events-none [&_svg]:inline-block [&_svg]:align-middle [&_svg:not([class*='size-'])]:size-3.5 *:[svg]:me-1.5",
				className,
			)}
			{...props}
		/>
	);
}

/**
 * The block's controls. Inside the header they sit inline; placed directly in `CodeBlock` they
 * float top-right on a `control` chip and appear on hover or focus (always on coarse pointers).
 */
function CodeBlockActions({
	className,
	...props
}: React.ComponentProps<"div">) {
	return (
		<div
			data-slot="code-block-actions"
			className={cn(
				"[[data-slot=code-block]>&]:*:[button]:bg-control [[data-slot=code-block]>&]:*:[button]:inset-ring-edge [[data-slot=code-block]>&]:*:[button]:shadow-xs",
				// Literal, not derived from `surfaceBlur`: Tailwind only sees whole class strings.
				"[[data-slot=code-block]>&]:*:[button]:backdrop-blur-md [[data-slot=code-block]>&]:*:[button]:backdrop-saturate-140",
				"-my-1 ms-auto -me-1.5 flex shrink-0 items-center gap-1 [[data-slot=code-block]>&]:absolute [[data-slot=code-block]>&]:end-3 [[data-slot=code-block]>&]:top-3 [[data-slot=code-block]>&]:z-10 [[data-slot=code-block]>&]:m-0 [[data-slot=code-block]>&]:opacity-0 [[data-slot=code-block]>&]:transition-opacity [[data-slot=code-block]>&]:group-focus-within/code-block:opacity-100 [[data-slot=code-block]>&]:group-hover/code-block:opacity-100 group-data-[size=sm]/code-block:[[data-slot=code-block]>&]:end-2 group-data-[size=sm]/code-block:[[data-slot=code-block]>&]:top-2 [[data-slot=code-block]>&]:pointer-coarse:opacity-100 [[data-slot=code-block]>&]:*:[button]:inset-ring",
				className,
			)}
			{...props}
		/>
	);
}

/**
 * A 24px copy-to-clipboard button for `value`; shows a check for two seconds and announces it.
 * `label` and `copiedLabel` name it before and after copying.
 */
function CodeBlockCopyButton({
	value,
	label = "Copy",
	copiedLabel = "Copied",
	variant = "ghost",
	size = "icon-xs",
	className,
	onClick,
	...props
}: React.ComponentProps<typeof Button> & {
	value: string;
	label?: string;
	copiedLabel?: string;
}) {
	const [copied, setCopied] = React.useState(false);

	React.useEffect(() => {
		if (!copied) {
			return;
		}

		const timeout = setTimeout(() => setCopied(false), 2000);
		return () => clearTimeout(timeout);
	}, [copied]);

	return (
		<>
			<Button
				data-slot="code-block-copy-button"
				data-copied={copied || undefined}
				variant={variant}
				size={size}
				aria-label={copied ? copiedLabel : label}
				className={className}
				onClick={(event) => {
					onClick?.(event);
					navigator.clipboard
						.writeText(value)
						.then(() => setCopied(true))
						.catch(() => {});
				}}
				{...props}
			>
				{copied ? <CheckIcon /> : <CopyIcon />}
			</Button>
			<span aria-live="polite" className="sr-only">
				{copied ? copiedLabel : ""}
			</span>
		</>
	);
}

/**
 * The scrolling, focusable `<pre>` body: 12/20 mono on `muted`. `lineNumbers` splits string
 * children into numbered `CodeBlockLine`s (a muted gutter, then the diff marker column); `wrap`
 * soft-wraps instead of scrolling sideways.
 */
function CodeBlockContent({
	className,
	children,
	style,
	wrap = false,
	lineNumbers = false,
	startLine = 1,
	...props
}: React.ComponentProps<"pre"> & {
	wrap?: boolean;
	lineNumbers?: boolean;
	startLine?: number;
}) {
	return (
		<pre
			data-slot="code-block-content"
			data-wrap={wrap || undefined}
			data-numbered={lineNumbers || undefined}
			dir="ltr"
			// biome-ignore lint/a11y/noNoninteractiveTabindex: a scrolling region must be focusable so keyboard users can scroll it
			tabIndex={0}
			style={{ counterReset: `line ${startLine - 1}`, ...style }}
			className={cn(
				"scroll-fade-x data-wrap:scroll-fade-y bg-muted min-h-0 min-w-0 scrollbar-thin overflow-auto px-3 py-2 text-start font-mono text-xs leading-5 outline-none group-data-[size=sm]/code-block:px-2.5 group-data-[size=sm]/code-block:py-1.5 data-wrap:wrap-break-word data-wrap:whitespace-pre-wrap",
				className,
			)}
			{...props}
		>
			<code
				data-slot="code-block-code"
				className="grid min-h-lh min-w-max content-start in-data-numbered:grid-cols-[auto_auto_1fr] in-data-wrap:min-w-0"
			>
				{lineNumbers && typeof children === "string"
					? children
							.replace(/\n$/, "")
							.split("\n")
							.map((line, index) => (
								// biome-ignore lint/suspicious/noArrayIndexKey: lines are positional; the line number is the identity
								<CodeBlockLine key={index}>
									{line}
								</CodeBlockLine>
							))
					: children}
			</code>
		</pre>
	);
}

/**
 * Class recipe for `CodeBlockLine`: the line-number gutter (`muted-foreground` at 70%), the diff
 * marker column, and the washes: `added` `success/10`, `removed` `destructive/10`, `highlighted`
 * `accent`. Numbered lines sit on a three-column subgrid (number, marker, code) with no start
 * padding, so the 28px number gutter starts at the frame's edge; the marker is the `::after`,
 * ordered before the code.
 */
const codeBlockLineVariants = cva(
	"before:text-muted-foreground/70 after:text-muted-foreground relative -mx-3 block min-h-lh px-3 group-data-[size=sm]/code-block:-mx-2.5 group-data-[size=sm]/code-block:px-2.5 before:min-w-5 before:pe-2 before:text-end after:absolute after:start-1 after:top-0 after:content-[''] after:select-none in-data-numbered:col-span-3 in-data-numbered:grid in-data-numbered:grid-cols-subgrid in-data-numbered:ps-0 in-data-numbered:[counter-increment:line] in-data-numbered:*:order-last group-data-[size=sm]/code-block:in-data-numbered:ps-0 in-data-numbered:before:content-[counter(line)] in-data-numbered:before:select-none in-data-numbered:after:static in-data-numbered:after:w-3.5 in-data-numbered:supports-[content:counter(line)_/_'']:before:content-[counter(line)_/_'']",
	{
		variants: {
			variant: {
				default: "",
				added: "bg-success/10 after:text-success after:content-['+']",
				removed:
					"bg-destructive/10 after:text-destructive after:content-['−']",
				highlighted: "bg-accent",
			},
		},
		defaultVariants: {
			variant: "default",
		},
	},
);

/** One line of code; `variant` marks it added (`+`), removed (`−`), or highlighted. */
function CodeBlockLine({
	className,
	variant = "default",
	children,
	...props
}: React.ComponentProps<"span"> & VariantProps<typeof codeBlockLineVariants>) {
	// An empty line holds a newline so copying a selection keeps blank lines.
	const empty =
		children === undefined ||
		children === null ||
		children === "" ||
		(Array.isArray(children) && children.length === 0);

	return (
		<span
			data-slot="code-block-line"
			data-variant={variant}
			className={cn(codeBlockLineVariants({ variant }), className)}
			{...props}
		>
			<span data-slot="code-block-line-content" className="min-w-0">
				{empty ? "\n" : children}
			</span>
		</span>
	);
}

/** The block's bottom row for captions or actions, in `muted-foreground` over a `border` rule. */
function CodeBlockFooter({ className, ...props }: React.ComponentProps<"div">) {
	return (
		<div
			data-slot="code-block-footer"
			className={cn(
				"border-border text-muted-foreground flex min-h-8 min-w-0 shrink-0 items-center gap-2 border-t py-1.5 ps-3 pe-1.5 group-data-[size=sm]/code-block:py-1 group-data-[size=sm]/code-block:ps-2.5 group-data-[size=sm]/code-block:pe-1",
				className,
			)}
			{...props}
		/>
	);
}

export {
	CodeBlock,
	CodeBlockActions,
	CodeBlockContent,
	CodeBlockCopyButton,
	CodeBlockFooter,
	CodeBlockHeader,
	CodeBlockLine,
	CodeBlockTitle,
	codeBlockLineVariants,
	codeBlockVariants,
};
