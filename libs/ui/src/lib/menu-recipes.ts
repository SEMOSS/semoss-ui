/**
 * Class recipes shared by the Base UI menus (Dropdown Menu, Context Menu, Menubar) and, where
 * the look is the same, Command. Internal, as `recipes.ts`: each menu imports these so its popup,
 * items, and hints stay identical to the others.
 */

/** The menu popup box on top of `popupSurface`: `rounded-2xl`, `p-1`, at least 192px wide, scrolling within the space available. */
export const menuPopup =
	"z-50 max-h-(--available-height) min-w-48 overflow-x-hidden overflow-y-auto rounded-2xl p-1 outline-none";

/** A `variant="destructive"` menu item: `destructive` text and icon, a destructive tint on highlight. */
export const menuItemDestructive =
	"data-[variant=destructive]:text-destructive data-[variant=destructive]:data-highlighted:bg-destructive/10 data-[variant=destructive]:data-highlighted:text-destructive dark:data-[variant=destructive]:data-highlighted:bg-destructive/20 data-[variant=destructive]:[&_svg:not([class*='text-'])]:text-destructive";

/** A submenu trigger keeps the `muted` highlight while its submenu is open. */
export const menuSubTriggerOpen =
	"data-popup-open:bg-muted data-popup-open:text-foreground";

/** The 16px column at the start of a checkbox or radio item that holds its check or dot. */
export const menuItemIndicator =
	"pointer-events-none absolute start-2 flex size-4 items-center justify-center";

/** The same 16px column at the end of a Select or Combobox item, where those lists put the check. */
export const menuItemIndicatorEnd =
	"pointer-events-none absolute end-2 flex size-4 items-center justify-center";

/** The 8px dot that marks the chosen radio item. */
export const menuRadioDot = "bg-foreground size-2 rounded-full";

/** A `border` rule between item groups, inset 6px. */
export const menuSeparator = "bg-border mx-1.5 my-1 h-px";

/** The keyboard shortcut hint at the end of an item: 12px `muted-foreground` text. */
export const menuShortcut =
	"text-muted-foreground ms-auto ps-4 text-xs tracking-wider";
