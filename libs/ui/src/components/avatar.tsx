import { Avatar as AvatarPrimitive } from "@base-ui/react/avatar";
import * as React from "react";
import { chartTones, chartToneTile } from "@/lib/chart-tone-classes";
import { cn } from "@/lib/utils";

/**
 * A person or agent picture on Base UI's `Avatar`: `sm` 24px (table rows), `default` 32px, `lg`
 * 40px, with a 2px ring in the page colour so overlapping avatars stay separate. It sits on
 * `card-solid`, so a translucent fallback tint never shows the avatar behind it.
 */
function Avatar({
	className,
	size = "default",
	...props
}: AvatarPrimitive.Root.Props & {
	size?: "default" | "sm" | "lg";
}) {
	return (
		<AvatarPrimitive.Root
			data-slot="avatar"
			data-size={size}
			className={cn(
				"group/avatar bg-card-solid ring-background relative flex size-8 shrink-0 rounded-full text-xs font-medium ring-2 select-none data-[size=lg]:size-10 data-[size=sm]:size-6",
				className,
			)}
			{...props}
		/>
	);
}

/** The avatar's picture; Base UI shows the fallback until it loads. */
function AvatarImage({ className, ...props }: AvatarPrimitive.Image.Props) {
	return (
		<AvatarPrimitive.Image
			data-slot="avatar-image"
			className={cn(
				"aspect-square size-full rounded-full object-cover",
				className,
			)}
			{...props}
		/>
	);
}

/** The board's fallback tints: the series palette (chart 1 to 8) at 15%, with the slot's colour as text. */
const fallbackTones = chartTones.slice(0, 8).map((tone) => chartToneTile[tone]);

/** Picks a stable tint for a name, so the same person always gets the same colour. */
function toneFor(name: string | undefined) {
	if (!name) return "bg-muted text-muted-foreground";
	let hash = 0;
	for (const letter of name) hash = (hash + (letter.codePointAt(0) ?? 0)) | 0;
	return fallbackTones[Math.abs(hash) % fallbackTones.length];
}

/**
 * Initials or an icon shown until the image loads, or when there is none. Tinted with a chart
 * slot picked from the initials, so the same person keeps one colour; an icon child gets
 * `muted`.
 */
function AvatarFallback({
	className,
	children,
	...props
}: AvatarPrimitive.Fallback.Props) {
	const label = typeof children === "string" ? children : undefined;
	return (
		<AvatarPrimitive.Fallback
			data-slot="avatar-fallback"
			className={cn(
				"flex size-full items-center justify-center rounded-full text-xs font-medium",
				toneFor(label),
				className,
			)}
			{...props}
		>
			{children}
		</AvatarPrimitive.Fallback>
	);
}

/**
 * A presence dot pinned to the avatar's bottom-right: `success` by default (pass a `bg-*` class
 * for another status), ringed in the page colour; 8px on `sm`, 10px on `default`, 12px on `lg`.
 */
function AvatarBadge({ className, ...props }: React.ComponentProps<"span">) {
	return (
		<span
			data-slot="avatar-badge"
			className={cn(
				"bg-success text-background ring-background absolute right-0 bottom-0 z-10 inline-flex items-center justify-center rounded-full ring-2 select-none",
				"group-data-[size=sm]/avatar:size-2 group-data-[size=sm]/avatar:[&>svg]:hidden",
				"group-data-[size=default]/avatar:size-2.5 group-data-[size=default]/avatar:[&>svg]:size-2",
				"group-data-[size=lg]/avatar:size-3 group-data-[size=lg]/avatar:[&>svg]:size-2",
				className,
			)}
			{...props}
		/>
	);
}

/**
 * Overlapping avatars, 8px apart, each keeping its 2px page-colour ring. Set `max` to show that
 * many and end with a `+N` count for the rest; or place an `AvatarGroupCount` yourself.
 */
function AvatarGroup({
	className,
	max,
	children,
	...props
}: React.ComponentProps<"div"> & {
	/** The most avatars to show; the rest fold into a `+N` count. */
	max?: number;
}) {
	const items = React.Children.toArray(children);
	const hidden =
		max !== undefined && items.length > max ? items.length - max : 0;
	return (
		<div
			data-slot="avatar-group"
			className={cn(
				"group/avatar-group *:data-[slot=avatar]:ring-background flex -space-x-2 *:data-[slot=avatar]:ring-2",
				className,
			)}
			{...props}
		>
			{hidden > 0 ? items.slice(0, max) : children}
			{hidden > 0 && <AvatarGroupCount>+{hidden}</AvatarGroupCount>}
		</div>
	);
}

/** The `+N` chip that ends an Avatar Group: `muted` with `foreground` text, sized to match the avatars. */
function AvatarGroupCount({
	className,
	...props
}: React.ComponentProps<"div">) {
	return (
		<div
			data-slot="avatar-group-count"
			className={cn(
				"bg-muted text-foreground ring-background relative flex size-8 shrink-0 items-center justify-center rounded-full text-xs font-medium tabular-nums ring-2 group-has-data-[size=lg]/avatar-group:size-10 group-has-data-[size=sm]/avatar-group:size-6 [&>svg]:size-4 group-has-data-[size=lg]/avatar-group:[&>svg]:size-5 group-has-data-[size=sm]/avatar-group:[&>svg]:size-3",
				className,
			)}
			{...props}
		/>
	);
}

export {
	Avatar,
	AvatarBadge,
	AvatarFallback,
	AvatarGroup,
	AvatarGroupCount,
	AvatarImage,
};
