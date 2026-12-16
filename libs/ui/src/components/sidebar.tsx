import { mergeProps } from "@base-ui/react/merge-props";
import { useRender } from "@base-ui/react/use-render";
import { cva, type VariantProps } from "class-variance-authority";
import { ChevronRightIcon, PanelLeftIcon, PinIcon, XIcon } from "lucide-react";
import * as React from "react";
import { Button } from "@/components/button";
import { Input } from "@/components/input";
import { Separator } from "@/components/separator";
import {
	Sheet,
	SheetContent,
	SheetDescription,
	SheetHeader,
	SheetTitle,
} from "@/components/sheet";
import { Skeleton } from "@/components/skeleton";
import { surfaceVariants } from "@/components/surface";
import { Tooltip, TooltipContent, TooltipTrigger } from "@/components/tooltip";
import { useIsMobile } from "@/hooks/use-mobile";
import { surfaceBlur } from "@/lib/recipes";
import { cn } from "@/lib/utils";

const SIDEBAR_COOKIE_NAME = "sidebar_state";
const SIDEBAR_COOKIE_MAX_AGE = 60 * 60 * 24 * 7;
const SIDEBAR_WIDTH = "16rem";
const SIDEBAR_WIDTH_MOBILE = "18rem";
const SIDEBAR_WIDTH_ICON = "3rem";
const SIDEBAR_KEYBOARD_SHORTCUT = "b";

type SidebarContextProps = {
	state: "expanded" | "collapsed";
	open: boolean;
	setOpen: (open: boolean) => void;
	openMobile: boolean;
	setOpenMobile: (open: boolean) => void;
	isMobile: boolean;
	toggleSidebar: () => void;
};

const SidebarContext = React.createContext<SidebarContextProps | null>(null);

/** Reads the nearest `SidebarProvider`: open state, mobile state, and `toggleSidebar`. */
function useSidebar() {
	const context = React.useContext(SidebarContext);
	if (!context) {
		throw new Error("useSidebar must be used within a SidebarProvider.");
	}

	return context;
}

/**
 * Owns the sidebar's open state (controlled with `open` / `onOpenChange`, or remembered in a
 * cookie), the Cmd/Ctrl+B shortcut, and the `--sidebar-width` variables; hosts set their width
 * by overriding `--sidebar-width` in `style`.
 * Transparent even around an `inset` sidebar, unlike upstream, so the backdrop scene shows.
 */
function SidebarProvider({
	defaultOpen = true,
	open: openProp,
	onOpenChange: setOpenProp,
	className,
	style,
	children,
	...props
}: React.ComponentProps<"div"> & {
	defaultOpen?: boolean;
	open?: boolean;
	onOpenChange?: (open: boolean) => void;
}) {
	const isMobile = useIsMobile();
	const [openMobile, setOpenMobile] = React.useState(false);

	// Uncontrolled state; `open` / `onOpenChange` take over when the host controls the sidebar.
	const [_open, _setOpen] = React.useState(defaultOpen);
	const open = openProp ?? _open;
	const setOpen = React.useCallback(
		(value: boolean | ((value: boolean) => boolean)) => {
			const openState = typeof value === "function" ? value(open) : value;
			if (setOpenProp) {
				setOpenProp(openState);
			} else {
				_setOpen(openState);
			}

			// Remembers the state across reloads. The Cookie Store API is async and not in every
			// supported browser, so this stays a synchronous `document.cookie` write.
			// biome-ignore lint/suspicious/noDocumentCookie: see above.
			document.cookie = `${SIDEBAR_COOKIE_NAME}=${openState}; path=/; max-age=${SIDEBAR_COOKIE_MAX_AGE}`;
		},
		[setOpenProp, open],
	);

	const toggleSidebar = React.useCallback(() => {
		return isMobile
			? setOpenMobile((open) => !open)
			: setOpen((open) => !open);
	}, [isMobile, setOpen]);

	React.useEffect(() => {
		const handleKeyDown = (event: KeyboardEvent) => {
			if (
				event.key === SIDEBAR_KEYBOARD_SHORTCUT &&
				(event.metaKey || event.ctrlKey)
			) {
				event.preventDefault();
				toggleSidebar();
			}
		};

		window.addEventListener("keydown", handleKeyDown);
		return () => window.removeEventListener("keydown", handleKeyDown);
	}, [toggleSidebar]);

	// Exposed as `data-state` so parts style the collapsed sidebar with Tailwind variants.
	const state = open ? "expanded" : "collapsed";

	const contextValue = React.useMemo<SidebarContextProps>(
		() => ({
			state,
			open,
			setOpen,
			isMobile,
			openMobile,
			setOpenMobile,
			toggleSidebar,
		}),
		[state, open, setOpen, isMobile, openMobile, toggleSidebar],
	);

	return (
		<SidebarContext.Provider value={contextValue}>
			<div
				data-slot="sidebar-wrapper"
				style={
					{
						"--sidebar-width": SIDEBAR_WIDTH,
						"--sidebar-width-icon": SIDEBAR_WIDTH_ICON,
						...style,
					} as React.CSSProperties
				}
				className={cn(
					"group/sidebar-wrapper flex min-h-svh w-full",
					className,
				)}
				{...props}
			>
				{children}
			</div>
		</SidebarContext.Provider>
	);
}

/**
 * The board surface for each `variant`, all on the `sidebar` material:
 * - `sidebar` (default): the app nav, flush to its side at full height, square on that side and
 *   `rounded-3xl` (24px) on the side facing the page, edged in `sidebar-border`
 * - `floating`: held off every edge by the container's `p-2`, `rounded-2xl` with `shadow-sm`, edged
 *   in `sidebar-border`
 * - `inset`: a flush, borderless rail beside a `SidebarInset` card
 */
function sidebarSurface(
	variant: "sidebar" | "floating" | "inset",
	side: "left" | "right",
) {
	if (variant === "inset")
		return cn("bg-sidebar text-sidebar-foreground", surfaceBlur);
	if (variant === "floating")
		return cn(
			surfaceVariants({ material: "sidebar" }),
			"border-sidebar-border rounded-2xl shadow-sm",
		);
	return cn(
		surfaceVariants({ material: "sidebar" }),
		"border-sidebar-border",
		side === "left"
			? "rounded-r-3xl border-l-0"
			: "rounded-l-3xl border-r-0",
	);
}

/**
 * The sidebar. On desktop it collapses `offcanvas` (slides away) or to `icon` width, or stays put
 * in the flow of its parent with `collapsible="none"` (a docked panel); on mobile it opens
 * as a `Sheet`. `variant` picks the board surface (see `sidebarSurface`): `sidebar`, `floating`,
 * or `inset`. `mobileTitle` and `mobileDescription` name that Sheet for screen readers.
 */
function Sidebar({
	side = "left",
	variant = "sidebar",
	collapsible = "offcanvas",
	mobileTitle = "Sidebar",
	mobileDescription = "Displays the mobile sidebar.",
	className,
	children,
	dir,
	...props
}: React.ComponentProps<"div"> & {
	side?: "left" | "right";
	variant?: "sidebar" | "floating" | "inset";
	collapsible?: "offcanvas" | "icon" | "none";
	mobileTitle?: string;
	mobileDescription?: string;
}) {
	const { isMobile, state, openMobile, setOpenMobile } = useSidebar();

	if (collapsible === "none") {
		return (
			<div
				data-slot="sidebar"
				data-variant={variant}
				data-side={side}
				className={cn(
					"group/sidebar text-sidebar-foreground flex h-full w-(--sidebar-width) flex-col",
					sidebarSurface(variant, side),
					className,
				)}
				{...props}
			>
				{children}
			</div>
		);
	}

	if (isMobile) {
		return (
			<Sheet open={openMobile} onOpenChange={setOpenMobile} {...props}>
				<SheetContent
					dir={dir}
					data-sidebar="sidebar"
					data-slot="sidebar"
					data-mobile="true"
					className="bg-sidebar text-sidebar-foreground w-(--sidebar-width) p-0 [&>button]:hidden"
					style={
						{
							"--sidebar-width": SIDEBAR_WIDTH_MOBILE,
						} as React.CSSProperties
					}
					side={side}
				>
					<SheetHeader className="sr-only">
						<SheetTitle>{mobileTitle}</SheetTitle>
						<SheetDescription>{mobileDescription}</SheetDescription>
					</SheetHeader>
					<div className="flex h-full w-full flex-col">
						{children}
					</div>
				</SheetContent>
			</Sheet>
		);
	}

	return (
		<div
			className="group group/sidebar peer text-sidebar-foreground hidden md:block"
			data-state={state}
			data-collapsible={state === "collapsed" ? collapsible : ""}
			data-variant={variant}
			data-side={side}
			data-slot="sidebar"
		>
			{/* This is what handles the sidebar gap on desktop */}
			<div
				data-slot="sidebar-gap"
				className={cn(
					"relative w-(--sidebar-width) bg-transparent transition-[width] duration-200 ease-linear",
					"group-data-[collapsible=offcanvas]:w-0",
					"group-data-[side=right]:rotate-180",
					variant === "floating"
						? "group-data-[collapsible=icon]:w-[calc(var(--sidebar-width-icon)+(--spacing(4)))]"
						: "group-data-[collapsible=icon]:w-(--sidebar-width-icon)",
				)}
			/>
			<div
				data-slot="sidebar-container"
				data-side={side}
				className={cn(
					"fixed inset-y-0 z-10 hidden h-svh w-(--sidebar-width) transition-[left,right,width] duration-200 ease-linear data-[side=left]:left-0 data-[side=left]:group-data-[collapsible=offcanvas]:left-[calc(var(--sidebar-width)*-1)] data-[side=right]:right-0 data-[side=right]:group-data-[collapsible=offcanvas]:right-[calc(var(--sidebar-width)*-1)] md:flex",
					// Only `floating` holds off the page edges; `sidebar` and `inset` sit flush.
					variant === "floating"
						? "group-data-[collapsible=icon]:w-[calc(var(--sidebar-width-icon)+(--spacing(4))+2px)] p-2"
						: "group-data-[collapsible=icon]:w-(--sidebar-width-icon)",
					className,
				)}
				{...props}
			>
				<div
					data-sidebar="sidebar"
					data-slot="sidebar-inner"
					className={cn(
						"flex size-full flex-col overflow-hidden",
						sidebarSurface(variant, side),
					)}
				>
					{children}
				</div>
			</div>
		</div>
	);
}

/**
 * The ghost icon button that toggles the nearest sidebar (Cmd/Ctrl+B does the same); `label`
 * names it for screen readers.
 */
function SidebarTrigger({
	className,
	onClick,
	label = "Toggle Sidebar",
	...props
}: React.ComponentProps<typeof Button> & { label?: string }) {
	const { toggleSidebar } = useSidebar();

	return (
		<Button
			data-sidebar="trigger"
			data-slot="sidebar-trigger"
			variant="ghost"
			size="icon-sm"
			className={cn(className)}
			onClick={(event) => {
				onClick?.(event);
				toggleSidebar();
			}}
			{...props}
		>
			<PanelLeftIcon className="rtl:-scale-x-100" />
			<span className="sr-only">{label}</span>
		</Button>
	);
}

/** A thin hit strip on the sidebar's edge that toggles it on click; `label` is its name and tooltip. */
function SidebarRail({
	className,
	label = "Toggle Sidebar",
	...props
}: React.ComponentProps<"button"> & { label?: string }) {
	const { toggleSidebar } = useSidebar();

	return (
		<button
			data-sidebar="rail"
			data-slot="sidebar-rail"
			aria-label={label}
			tabIndex={-1}
			onClick={toggleSidebar}
			title={label}
			className={cn(
				"hover:after:bg-sidebar-border absolute inset-y-0 z-20 hidden w-4 transition-all ease-linear group-data-[side=left]:-right-4 group-data-[side=right]:left-0 after:absolute after:inset-y-0 after:start-1/2 after:w-0.5 sm:flex ltr:-translate-x-1/2 rtl:-translate-x-1/2",
				"in-data-[side=left]:cursor-w-resize in-data-[side=right]:cursor-e-resize",
				"[[data-side=left][data-state=collapsed]_&]:cursor-e-resize [[data-side=right][data-state=collapsed]_&]:cursor-w-resize",
				"hover:group-data-[collapsible=offcanvas]:bg-sidebar group-data-[collapsible=offcanvas]:translate-x-0 group-data-[collapsible=offcanvas]:after:left-full",
				"[[data-side=left][data-collapsible=offcanvas]_&]:-right-2",
				"[[data-side=right][data-collapsible=offcanvas]_&]:-left-2",
				className,
			)}
			{...props}
		/>
	);
}

/** The page beside an `inset` sidebar, raised as a `rounded-2xl` card with `shadow-sm`. */
function SidebarInset({ className, ...props }: React.ComponentProps<"main">) {
	return (
		<main
			data-slot="sidebar-inset"
			className={cn(
				"bg-background relative flex w-full flex-1 flex-col md:peer-data-[variant=inset]:m-2 md:peer-data-[variant=inset]:ms-0 md:peer-data-[variant=inset]:rounded-2xl md:peer-data-[variant=inset]:shadow-sm md:peer-data-[variant=inset]:peer-data-[state=collapsed]:ms-2",
				className,
			)}
			{...props}
		/>
	);
}

/** A compact search field for the sidebar header, on the board's field. */
function SidebarInput({
	className,
	...props
}: React.ComponentProps<typeof Input>) {
	return (
		<Input
			data-slot="sidebar-input"
			data-sidebar="input"
			className={cn("h-8 w-full shadow-none", className)}
			{...props}
		/>
	);
}

/** The top block: brand, switcher, or search. */
function SidebarHeader({ className, ...props }: React.ComponentProps<"div">) {
	return (
		<div
			data-slot="sidebar-header"
			data-sidebar="header"
			className={cn("flex flex-col gap-2 p-2", className)}
			{...props}
		/>
	);
}

/** The bottom block: account or settings. */
function SidebarFooter({ className, ...props }: React.ComponentProps<"div">) {
	return (
		<div
			data-slot="sidebar-footer"
			data-sidebar="footer"
			className={cn("flex flex-col gap-2 p-2", className)}
			{...props}
		/>
	);
}

/**
 * A `sidebar-border` rule between sidebar blocks, inset 8px from each side. The app drawers no
 * longer use it: The board separates groups by space, labels and the scroll edge fade.
 */
function SidebarSeparator({
	className,
	...props
}: React.ComponentProps<typeof Separator>) {
	return (
		<Separator
			data-slot="sidebar-separator"
			data-sidebar="separator"
			className={cn(
				"bg-sidebar-border mx-2 data-[orientation=horizontal]:w-auto",
				className,
			)}
			{...props}
		/>
	);
}

/**
 * The scrolling middle of the sidebar that holds the groups. Its bottom edge fades out (the scroll
 * edge effect) so rows dissolve before the pinned footer, which replaces a divider line there.
 */
function SidebarContent({ className, ...props }: React.ComponentProps<"div">) {
	return (
		<div
			data-slot="sidebar-content"
			data-sidebar="content"
			className={cn(
				"no-scrollbar flex min-h-0 flex-1 flex-col overflow-auto mask-b-from-95% group-data-[collapsible=icon]:overflow-hidden",
				className,
			)}
			{...props}
		/>
	);
}

/** A labelled section of the nav, `py-2` so two groups sit 16px apart with no rule between. */
function SidebarGroup({ className, ...props }: React.ComponentProps<"div">) {
	return (
		<div
			data-slot="sidebar-group"
			data-sidebar="group"
			className={cn(
				"relative flex w-full min-w-0 flex-col px-2 py-2",
				className,
			)}
			{...props}
		/>
	);
}

/**
 * The disclosure chevron that hangs in the gutter left of a group heading, so the heading text
 * keeps the edge of the rows below it. It turns down when the element it sits in reports
 * `aria-expanded` or `data-panel-open`; the heading must be `relative`.
 */
function SidebarGroupChevron({
	className,
	...props
}: React.ComponentProps<typeof ChevronRightIcon>) {
	return (
		<ChevronRightIcon
			aria-hidden="true"
			data-slot="sidebar-group-chevron"
			className={cn(
				"text-muted-foreground/60 absolute -start-1.5 top-1/2 size-3! -translate-y-1/2 transition-transform in-aria-expanded:rotate-90 in-data-panel-open:rotate-90",
				className,
			)}
			{...props}
		/>
	);
}

/**
 * A group's heading: 12px medium `muted-foreground`, hidden at icon width.
 *
 * With `expandable`, the heading is the group's disclosure control: a chevron hangs in the gutter
 * to the left of the text, so the text stays on the same edge as the rows below it. The chevron
 * turns down when the element it sits in reports `aria-expanded` or `data-panel-open` (a Base UI
 * `CollapsibleTrigger` or a button), so render the label as that element. The gutter lies outside
 * the label, so the parent must not clip it: give a scroll container `-ms-2 ps-2`.
 */
function SidebarGroupLabel({
	className,
	render,
	expandable,
	children,
	...props
}: useRender.ComponentProps<"div"> &
	React.ComponentProps<"div"> & { expandable?: boolean }) {
	return useRender({
		defaultTagName: "div",
		props: mergeProps<"div">(
			{
				className: cn(
					"text-muted-foreground ring-ring flex h-8 shrink-0 items-center rounded-md px-2 text-xs font-medium outline-hidden transition-[margin,opacity] duration-200 ease-linear group-data-[collapsible=icon]:-mt-8 group-data-[collapsible=icon]:opacity-0 focus-visible:ring-2 [&>svg]:size-4 [&>svg]:shrink-0",
					expandable && "relative gap-2",
					className,
				),
				children: expandable ? (
					<>
						{children}
						<SidebarGroupChevron />
					</>
				) : (
					children
				),
			},
			props,
		),
		render,
		state: {
			slot: "sidebar-group-label",
			sidebar: "group-label",
		},
	});
}

/**
 * The drawer's pin control: a 28px round button that shows what pressing it does. A pin while the
 * drawer floats pins it; an X while it is pinned closes it and unpins it. A tooltip says which. The
 * apps keep the pinned state and translate the two labels.
 */
function SidebarPinButton({
	pinned,
	onPinnedChange,
	labels,
	className,
	...props
}: Omit<React.ComponentProps<typeof Button>, "children" | "onClick"> & {
	pinned: boolean;
	onPinnedChange: (pinned: boolean) => void;
	labels: { pin: string; unpin: string };
}) {
	const label = pinned ? labels.unpin : labels.pin;
	return (
		<Tooltip>
			<TooltipTrigger
				render={
					<Button
						type="button"
						variant="ghost"
						size="icon-sm"
						className={cn("rounded-full", className)}
						aria-label={label}
						aria-pressed={pinned}
						onClick={() => onPinnedChange(!pinned)}
						{...props}
					/>
				}
			>
				{pinned ? <XIcon /> : <PinIcon />}
			</TooltipTrigger>
			<TooltipContent side="bottom">{label}</TooltipContent>
		</Tooltip>
	);
}

/** A small icon action in a group's header, for example "add". */
function SidebarGroupAction({
	className,
	render,
	...props
}: useRender.ComponentProps<"button"> & React.ComponentProps<"button">) {
	return useRender({
		defaultTagName: "button",
		props: mergeProps<"button">(
			{
				className: cn(
					"text-sidebar-foreground ring-ring hover:bg-sidebar-accent hover:text-sidebar-accent-foreground absolute end-3 top-3.5 flex aspect-square w-5 items-center justify-center rounded-md p-0 outline-hidden transition-transform group-data-[collapsible=icon]:hidden after:absolute after:-inset-2 focus-visible:ring-2 md:after:hidden [&>svg]:size-4 [&>svg]:shrink-0",
					className,
				),
			},
			props,
		),
		render,
		state: {
			slot: "sidebar-group-action",
			sidebar: "group-action",
		},
	});
}

/** The body of a group, usually a `SidebarMenu`. */
function SidebarGroupContent({
	className,
	...props
}: React.ComponentProps<"div">) {
	return (
		<div
			data-slot="sidebar-group-content"
			data-sidebar="group-content"
			className={cn("w-full text-sm", className)}
			{...props}
		/>
	);
}

/** The list of nav items, 2px apart. */
function SidebarMenu({ className, ...props }: React.ComponentProps<"ul">) {
	return (
		<ul
			data-slot="sidebar-menu"
			data-sidebar="menu"
			className={cn("flex w-full min-w-0 flex-col gap-0.5", className)}
			{...props}
		/>
	);
}

/** One nav entry; positions its action and badge. */
function SidebarMenuItem({ className, ...props }: React.ComponentProps<"li">) {
	return (
		<li
			data-slot="sidebar-menu-item"
			data-sidebar="menu-item"
			className={cn("group/menu-item relative", className)}
			{...props}
		/>
	);
}

/**
 * Class recipe for `SidebarMenuButton`: `rounded-xl` `px-2` rows, h-8 (`sm` h-7 `text-xs`, `lg`
 * h-12 for the account or brand row). Icons read `muted-foreground`; the active item sits on
 * `sidebar-accent` in `font-medium` with a `foreground` icon.
 */
const sidebarMenuButtonVariants = cva(
	"peer/menu-button group/menu-button ring-ring hover:bg-sidebar-accent hover:text-sidebar-accent-foreground active:bg-sidebar-accent active:text-sidebar-accent-foreground data-open:hover:bg-sidebar-accent data-open:hover:text-sidebar-accent-foreground data-active:bg-sidebar-accent data-active:text-sidebar-accent-foreground [&_svg:not([class*='text-'])]:text-muted-foreground flex w-full items-center gap-2 overflow-hidden rounded-xl px-2 text-start text-sm outline-hidden transition-[width,height,padding] group-has-data-[sidebar=menu-action]/menu-item:pe-8 group-data-[collapsible=icon]:size-8! group-data-[collapsible=icon]:p-2! focus-visible:ring-2 disabled:pointer-events-none disabled:opacity-50 aria-disabled:pointer-events-none aria-disabled:opacity-50 data-active:font-medium [&_svg]:size-4 [&_svg]:shrink-0 data-active:[&_svg:not([class*='text-'])]:text-current [&>span:last-child]:truncate",
	{
		variants: {
			variant: {
				default:
					"hover:bg-sidebar-accent hover:text-sidebar-accent-foreground",
			},
			size: {
				default: "h-8 text-sm",
				sm: "h-7 text-xs",
				lg: "h-12 text-sm group-data-[collapsible=icon]:p-0!",
			},
		},
		defaultVariants: {
			variant: "default",
			size: "default",
		},
	},
);

/**
 * A nav item's button or link (`render`). `isActive` marks the current page; `tooltip` labels it
 * while the sidebar is collapsed to icons.
 */
function SidebarMenuButton({
	render,
	isActive = false,
	variant = "default",
	size = "default",
	tooltip,
	className,
	...props
}: useRender.ComponentProps<"button"> &
	React.ComponentProps<"button"> & {
		isActive?: boolean;
		tooltip?: string | React.ComponentProps<typeof TooltipContent>;
	} & VariantProps<typeof sidebarMenuButtonVariants>) {
	const { isMobile, state } = useSidebar();
	const comp = useRender({
		defaultTagName: "button",
		props: mergeProps<"button">(
			{
				className: cn(
					sidebarMenuButtonVariants({ variant, size }),
					className,
				),
			},
			props,
		),
		render: !tooltip ? render : <TooltipTrigger render={render} />,
		state: {
			slot: "sidebar-menu-button",
			sidebar: "menu-button",
			size,
			active: isActive,
		},
	});

	if (!tooltip) {
		return comp;
	}

	if (typeof tooltip === "string") {
		tooltip = {
			children: tooltip,
		};
	}

	return (
		<Tooltip>
			{comp}
			<TooltipContent
				side="right"
				align="center"
				hidden={state !== "collapsed" || isMobile}
				{...tooltip}
			/>
		</Tooltip>
	);
}

/**
 * An icon action at a nav item's end: a 24px round cell on the drawer's shared right edge, so every
 * trailing control (a row's menu, a disclosure) lines up. `showOnHover` reveals it on hover or focus
 * with a mouse and keeps it visible on touch screens, whatever the width.
 */
function SidebarMenuAction({
	className,
	render,
	showOnHover = false,
	...props
}: useRender.ComponentProps<"button"> &
	React.ComponentProps<"button"> & {
		showOnHover?: boolean;
	}) {
	return useRender({
		defaultTagName: "button",
		props: mergeProps<"button">(
			{
				className: cn(
					"text-sidebar-foreground ring-ring peer-hover/menu-button:text-sidebar-accent-foreground hover:bg-sidebar-accent hover:text-sidebar-accent-foreground absolute end-1 top-1/2 flex size-6 -translate-y-1/2 items-center justify-center rounded-full p-0 outline-hidden transition-transform group-data-[collapsible=icon]:hidden after:absolute after:-inset-2 focus-visible:ring-2 md:after:hidden [&>svg]:size-4 [&>svg]:shrink-0",
					showOnHover &&
						"peer-data-active/menu-button:text-sidebar-accent-foreground aria-expanded:opacity-100 pointer-fine:opacity-0 pointer-fine:group-focus-within/menu-item:opacity-100 pointer-fine:group-hover/menu-item:opacity-100",
					className,
				),
			},
			props,
		),
		render,
		state: {
			slot: "sidebar-menu-action",
			sidebar: "menu-action",
		},
	});
}

/**
 * A count at a nav item's end, muted, in tabular figures, vertically centered on the row.
 * It steps in to leave room for a `SidebarMenuAction` on the same item.
 */
function SidebarMenuBadge({
	className,
	...props
}: React.ComponentProps<"div">) {
	return (
		<div
			data-slot="sidebar-menu-badge"
			data-sidebar="menu-badge"
			className={cn(
				"text-muted-foreground peer-hover/menu-button:text-sidebar-accent-foreground peer-data-active/menu-button:text-sidebar-accent-foreground pointer-events-none absolute end-2 top-1/2 flex h-5 min-w-5 -translate-y-1/2 items-center justify-center rounded-md px-1 text-xs tabular-nums select-none group-has-data-[sidebar=menu-action]/menu-item:end-8 group-data-[collapsible=icon]:hidden",
				className,
			)}
			{...props}
		/>
	);
}

/** A loading placeholder shaped like a nav item, with a random text width. */
function SidebarMenuSkeleton({
	className,
	showIcon = false,
	...props
}: React.ComponentProps<"div"> & {
	showIcon?: boolean;
}) {
	// Random width between 50 to 90%.
	const [width] = React.useState(() => {
		return `${Math.floor(Math.random() * 40) + 50}%`;
	});

	return (
		<div
			data-slot="sidebar-menu-skeleton"
			data-sidebar="menu-skeleton"
			className={cn(
				"flex h-8 items-center gap-2 rounded-xl px-2",
				className,
			)}
			{...props}
		>
			{showIcon && (
				<Skeleton
					className="size-4 rounded-md"
					data-sidebar="menu-skeleton-icon"
				/>
			)}
			<Skeleton
				className="h-4 max-w-(--skeleton-width) flex-1"
				data-sidebar="menu-skeleton-text"
				style={
					{
						"--skeleton-width": width,
					} as React.CSSProperties
				}
			/>
		</div>
	);
}

/** A nested list under a nav item, indented with a `sidebar-border` rule. */
function SidebarMenuSub({ className, ...props }: React.ComponentProps<"ul">) {
	return (
		<ul
			data-slot="sidebar-menu-sub"
			data-sidebar="menu-sub"
			className={cn(
				"border-sidebar-border mx-3.5 flex min-w-0 translate-x-px flex-col gap-1 border-s px-2.5 py-0.5 group-data-[collapsible=icon]:hidden",
				className,
			)}
			{...props}
		/>
	);
}

/** One entry of a `SidebarMenuSub`. */
function SidebarMenuSubItem({
	className,
	...props
}: React.ComponentProps<"li">) {
	return (
		<li
			data-slot="sidebar-menu-sub-item"
			data-sidebar="menu-sub-item"
			className={cn("group/menu-sub-item relative", className)}
			{...props}
		/>
	);
}

/** A nested nav item's h-7 `rounded-xl` link (`render`); `isActive` marks the current page. */
function SidebarMenuSubButton({
	render,
	size = "md",
	isActive = false,
	className,
	...props
}: useRender.ComponentProps<"a"> &
	React.ComponentProps<"a"> & {
		size?: "sm" | "md";
		isActive?: boolean;
	}) {
	return useRender({
		defaultTagName: "a",
		props: mergeProps<"a">(
			{
				className: cn(
					"text-sidebar-foreground ring-ring hover:bg-sidebar-accent hover:text-sidebar-accent-foreground active:bg-sidebar-accent active:text-sidebar-accent-foreground data-active:bg-sidebar-accent data-active:text-sidebar-accent-foreground [&>svg]:text-sidebar-accent-foreground flex h-7 min-w-0 -translate-x-px items-center gap-2 overflow-hidden rounded-xl px-2 outline-hidden group-data-[collapsible=icon]:hidden focus-visible:ring-2 disabled:pointer-events-none disabled:opacity-50 aria-disabled:pointer-events-none aria-disabled:opacity-50 data-active:font-medium data-[size=md]:text-sm data-[size=sm]:text-xs [&>span:last-child]:truncate [&>svg]:size-4 [&>svg]:shrink-0",
					className,
				),
			},
			props,
		),
		render,
		state: {
			slot: "sidebar-menu-sub-button",
			sidebar: "menu-sub-button",
			size,
			active: isActive,
		},
	});
}

export {
	Sidebar,
	SidebarContent,
	SidebarFooter,
	SidebarGroup,
	SidebarGroupAction,
	SidebarGroupChevron,
	SidebarGroupContent,
	SidebarGroupLabel,
	SidebarHeader,
	SidebarInput,
	SidebarInset,
	SidebarMenu,
	SidebarMenuAction,
	SidebarMenuBadge,
	SidebarMenuButton,
	SidebarMenuItem,
	SidebarMenuSkeleton,
	SidebarMenuSub,
	SidebarMenuSubButton,
	SidebarMenuSubItem,
	SidebarPinButton,
	SidebarProvider,
	SidebarRail,
	SidebarSeparator,
	SidebarTrigger,
	useSidebar,
};
