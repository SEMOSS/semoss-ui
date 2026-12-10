/**
 * Class recipes shared by the glass components in `src/components/`, taken from the board
 * ("SEMOSS Client: Design Inventory v2"). Internal: components import these so every field,
 * popup, and menu item reads the same; apps never do (they use the components, or
 * `surfaceVariants` for a custom surface).
 *
 * The board's glass levels, each a fill, a blur, and a lift:
 * control and field `glass · xl · xs`, card `card · xl · xs`, popover `popover · 2xl · md`,
 * overlay (dialog, sheet) `popover · 2xl · lg`. Radius and spacing are Tailwind's default steps.
 */

/** The 24px blur for controls, fields, cards, and toasts. Blur lives only in libs/ui. */
export const glassBlur = "backdrop-blur-xl backdrop-saturate-150";

/** The 40px blur for menus, popovers, dialogs, and sheets. */
export const popupBlur = "backdrop-blur-2xl backdrop-saturate-150";

/** Keyboard focus on any control: a 3px ring at 25%. */
export const focusRing =
	"outline-none focus-visible:border-ring focus-visible:ring-3 focus-visible:ring-ring/25";

/** An `aria-invalid` control: destructive border and a 3px ring at 20% (40% in dark). */
export const invalidRing =
	"aria-invalid:border-destructive aria-invalid:ring-3 aria-invalid:ring-destructive/20 dark:aria-invalid:ring-destructive/40";

/**
 * The board's field shell: Input, Input Group, Textarea, and the Select trigger. Glass fill,
 * `input` border, `shadow-xs`, the focus and invalid rings.
 */
export const fieldShell = `border border-input bg-glass text-foreground shadow-xs ${glassBlur} transition-[color,box-shadow,border-color] placeholder:text-muted-foreground ${focusRing} ${invalidRing} disabled:cursor-not-allowed disabled:opacity-50`;

/** The popover glass level: Popover, Hover Card, Select, Menu, Command, and Toast popups. */
export const popupSurface = `border border-glass-edge bg-popover text-popover-foreground shadow-md ${popupBlur}`;

/** The overlay glass level: Dialog, Alert Dialog, Sheet, and Command Dialog. */
export const overlaySurface = `border border-glass-edge bg-popover text-popover-foreground shadow-lg ${popupBlur}`;

/** Open and close motion for popups, driven by Base UI's starting and ending styles. */
export const popupMotion =
	"origin-(--transform-origin) transition-[opacity,scale] duration-150 data-starting-style:scale-95 data-starting-style:opacity-0 data-ending-style:scale-95 data-ending-style:opacity-0";

/**
 * A Base UI menu or select item: h-7, `rounded-xl`, px-2, highlighted on `muted`. Not for cmdk:
 * cmdk writes `data-disabled="false"` on enabled items, which the bare `data-disabled:` variant
 * matches, so CommandItem spells the same look with `data-[disabled=true]:`.
 */
export const menuItem =
	"relative flex h-7 cursor-default items-center gap-2 rounded-xl px-2 text-sm outline-hidden select-none data-highlighted:bg-muted data-highlighted:text-foreground data-disabled:pointer-events-none data-disabled:opacity-50 [&_svg]:pointer-events-none [&_svg]:shrink-0 [&_svg:not([class*='size-'])]:size-4 [&_svg:not([class*='text-'])]:text-muted-foreground";

/** A popup group label: 12px medium muted. */
export const groupLabel =
	"px-2 pt-1.5 pb-0.5 text-xs font-medium text-muted-foreground";

/** The selected pill in a `muted` track (Tabs, Toggle Group): `popover` fill and `shadow-sm`. */
export const selectedPill = "bg-popover text-foreground shadow-sm";

/** The segmented track behind Tabs and Toggle Group: `muted`, pill, 2px inset. */
export const mutedTrack =
	"inline-flex items-center rounded-full bg-muted p-0.5";

/**
 * Status tints: fill, text, and border for a status colour. Light fills at 10%, dark at 20%;
 * borders at 30% in both. No hover, so a static badge or alert stays put; interactive parts add
 * `statusTintHover`.
 */
export const statusTint = {
	destructive:
		"bg-destructive/10 text-destructive border-destructive/30 dark:bg-destructive/20",
	success: "bg-success/10 text-success border-success/30 dark:bg-success/20",
	warning: "bg-warning/10 text-warning border-warning/30 dark:bg-warning/20",
	info: "bg-info/10 text-info border-info/30 dark:bg-info/20",
} as const;

/** Hover for an interactive status tint: 20% in light, 30% in dark. */
export const statusTintHover = {
	destructive: "hover:bg-destructive/20 dark:hover:bg-destructive/30",
	success: "hover:bg-success/20 dark:hover:bg-success/30",
	warning: "hover:bg-warning/20 dark:hover:bg-warning/30",
	info: "hover:bg-info/20 dark:hover:bg-info/30",
} as const;
