import type * as React from "react";
import { cn } from "@/lib/utils";

/** A run of consecutive messages from one sender, stacked 6px apart. */
function MessageGroup({ className, ...props }: React.ComponentProps<"div">) {
	return (
		<div
			data-slot="message-group"
			className={cn("flex min-w-0 flex-col gap-1.5", className)}
			{...props}
		/>
	);
}

/**
 * One chat message: avatar plus content, 8px apart. `align="end"` mirrors it for the viewer's own
 * messages (a `tinted` bubble on the right); replies stay at the start, usually as a `ghost`
 * bubble under a header.
 */
function Message({
	className,
	align = "start",
	...props
}: React.ComponentProps<"div"> & { align?: "start" | "end" }) {
	return (
		<div
			data-slot="message"
			data-align={align}
			className={cn(
				"group/message relative flex w-full min-w-0 gap-2 text-sm data-[align=end]:flex-row-reverse",
				className,
			)}
			{...props}
		/>
	);
}

/** The sender's 32px `muted` avatar with a 14px icon, pinned to the body's last line (lifted above a footer). */
function MessageAvatar({ className, ...props }: React.ComponentProps<"div">) {
	return (
		<div
			data-slot="message-avatar"
			className={cn(
				"bg-muted text-foreground flex size-8 shrink-0 items-center justify-center self-end overflow-hidden rounded-full text-xs font-medium group-has-data-[slot=message-footer]/message:mb-6 [&_svg:not([class*='size-'])]:size-3.5",
				className,
			)}
			{...props}
		/>
	);
}

/** The message body column: bubbles, text, tool steps, attachments, `gap-2`. */
function MessageContent({ className, ...props }: React.ComponentProps<"div">) {
	return (
		<div
			data-slot="message-content"
			className={cn(
				"flex w-full min-w-0 flex-col gap-2 wrap-break-word group-data-[align=end]/message:*:data-slot:self-end",
				className,
			)}
			{...props}
		/>
	);
}

/** The sender line above the body: `text-xs font-medium` in `muted-foreground`, inset to the bubble's padding. */
function MessageHeader({ className, ...props }: React.ComponentProps<"div">) {
	return (
		<div
			data-slot="message-header"
			className={cn(
				"text-muted-foreground flex max-w-full min-w-0 items-center gap-2 px-3 text-xs font-medium group-has-data-[variant=ghost]/message:px-0",
				className,
			)}
			{...props}
		/>
	);
}

/** Meta under the body (time, status, actions): `text-xs` in `muted-foreground`, 14px icons. */
function MessageFooter({ className, ...props }: React.ComponentProps<"div">) {
	return (
		<div
			data-slot="message-footer"
			className={cn(
				"text-muted-foreground flex max-w-full min-w-0 items-center gap-2 px-3 text-xs group-has-data-[variant=ghost]/message:px-0 group-data-[align=end]/message:justify-end [&_svg:not([class*='size-'])]:size-3.5",
				className,
			)}
			{...props}
		/>
	);
}

export {
	Message,
	MessageAvatar,
	MessageContent,
	MessageFooter,
	MessageGroup,
	MessageHeader,
};
