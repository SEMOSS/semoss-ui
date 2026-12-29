/**
 * Class recipes shared by the components in `src/components/`, taken from the SEMOSS design
 * board. Internal: components import these so every field, popup, and menu item reads the same;
 * apps never do (they use the components, or `surfaceVariants` for a custom surface).
 *
 * The board's surface levels, each a fill, a blur, and a lift:
 * control and field `control · md · xs`, card `card · md · xs`, popover `popover · lg · md`,
 * overlay (dialog, sheet) `popover · lg · lg`. Radius and spacing are Tailwind's default steps.
 */

/**
 * The light `backdrop-blur-md` frost for controls, fields, cards, and bars. Kept light on purpose so the
 * backdrop still reads through. Blur lives only in libs/ui.
 */
export const surfaceBlur = "backdrop-blur-md backdrop-saturate-140";

/** The `backdrop-blur-lg` frost for menus, popovers, dialogs, and sheets. */
export const popupBlur = "backdrop-blur-lg backdrop-saturate-140";

/** Keyboard focus on any control: `ring-2 ring-ring`, offset by `ring-offset-2` in `background`. */
export const focusRing =
	"outline-none focus-visible:border-ring focus-visible:ring-2 focus-visible:ring-ring focus-visible:ring-offset-2 focus-visible:ring-offset-background";

/** An `aria-invalid` control: `border-destructive` and `ring-3 ring-destructive/20` (`/40` in dark). */
export const invalidRing =
	"aria-invalid:border-destructive aria-invalid:ring-3 aria-invalid:ring-destructive/20 dark:aria-invalid:ring-destructive/40";

/**
 * The board's field shell: Input, Input Group, Textarea, and the Select trigger. `control` fill,
 * `input` border, `shadow-xs`, the focus and invalid rings.
 */
export const fieldShell = `border border-input bg-control text-foreground shadow-xs ${surfaceBlur} transition-[color,box-shadow,border-color] placeholder:text-muted-foreground ${focusRing} ${invalidRing} disabled:cursor-not-allowed disabled:opacity-50`;

/** The popover level: Popover, Hover Card, Select, Menu, Command, and Toast popups. */
export const popupSurface = `border border-edge bg-popover text-popover-foreground shadow-md ${popupBlur}`;

/** The overlay level: Dialog, Alert Dialog, Sheet, and Command Dialog. */
export const overlaySurface = `border border-edge bg-popover text-popover-foreground shadow-lg ${popupBlur}`;

/** Open and close motion for popups, driven by Base UI's starting and ending styles. */
export const popupMotion =
	"origin-(--transform-origin) transition-[opacity,scale] duration-150 data-starting-style:scale-95 data-starting-style:opacity-0 data-ending-style:scale-95 data-ending-style:opacity-0";

/**
 * A Base UI menu or select item: at least h-7 (`py-1` lets a two-line item, such as a label over
 * a description, grow instead of overlapping the next), `rounded-xl`, px-2, highlighted on `muted`. Not for cmdk:
 * cmdk writes `data-disabled="false"` on enabled items, which the bare `data-disabled:` variant
 * matches, so CommandItem spells the same look with `data-[disabled=true]:`.
 */
export const menuItem =
	"relative flex min-h-7 cursor-default items-center gap-2 rounded-xl px-2 py-1 text-sm outline-hidden select-none data-highlighted:bg-muted data-highlighted:text-foreground data-disabled:pointer-events-none data-disabled:opacity-50 [&_svg]:pointer-events-none [&_svg]:shrink-0 [&_svg:not([class*='size-'])]:size-4 [&_svg:not([class*='text-'])]:text-muted-foreground";

/** A popup group label: `text-xs` medium `muted-foreground`. */
export const groupLabel =
	"px-2 pt-1.5 pb-0.5 text-xs font-medium text-muted-foreground";

/** The segmented track behind Toggle Group: `muted`, pill, `p-0.5` inset. */
export const mutedTrack =
	"inline-flex items-center rounded-full bg-muted p-0.5";

/** The segmented track behind Tabs: `track`, pill, `p-0.5` inset. */
export const tabsTrack = "inline-flex items-center rounded-full bg-track p-0.5";

/**
 * Status tints: fill, text, and border for a status colour. Fills are `/10` in light and `/15` in dark;
 * borders `/30` in both. No hover, so a static badge or alert stays put; interactive parts add
 * `statusTintHover`.
 */
export const statusTint = {
	destructive:
		"bg-destructive/10 text-destructive border-destructive/30 dark:bg-destructive/15",
	success: "bg-success/10 text-success border-success/30 dark:bg-success/15",
	warning: "bg-warning/10 text-warning border-warning/30 dark:bg-warning/15",
	info: "bg-info/10 text-info border-info/30 dark:bg-info/15",
} as const;

/** Hover for an interactive status tint: `/20` in light, `/25` in dark. */
export const statusTintHover = {
	destructive: "hover:bg-destructive/20 dark:hover:bg-destructive/25",
	success: "hover:bg-success/20 dark:hover:bg-success/25",
	warning: "hover:bg-warning/20 dark:hover:bg-warning/25",
	info: "hover:bg-info/20 dark:hover:bg-info/25",
} as const;
