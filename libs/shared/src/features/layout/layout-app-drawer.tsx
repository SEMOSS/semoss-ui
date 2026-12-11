import { PanelLeftOpen } from "lucide-react";
import { type CSSProperties, type ReactNode, useRef } from "react";
import { Button } from "@semoss/ui/button";
import { Sheet, SheetContent, SheetTitle } from "@semoss/ui/sheet";
import {
	Sidebar,
	SidebarContent,
	SidebarFooter,
	SidebarHeader,
	SidebarProvider,
	SidebarSeparator,
} from "@semoss/ui/sidebar";

/** Props for {@link LayoutAppDrawer}. */
export interface LayoutAppDrawerProps {
	/** Whether the drawer is pinned beside the page instead of opening over it. */
	pinned: boolean;
	/** Whether the overlay drawer is open; ignored while pinned. */
	open: boolean;
	/** Asks to open or close the overlay drawer. */
	onOpenChange: (open: boolean) => void;
	/** Pins or unpins the drawer. */
	onPinnedChange: (pinned: boolean) => void;
	/** Keeps the overlay open while one of its menus (account, help) is open. */
	holdOpen?: boolean;
	/** The brand row's start, usually an `LayoutAppBrand`. */
	brand: ReactNode;
	/** The navigation: `SidebarGroup`s, with `SidebarSeparator`s between them. */
	children: ReactNode;
	/** The footer menu: Help, then the account row. */
	footer?: ReactNode;
	/** Translated labels for the pin button and the drawer's screen-reader title. */
	labels: { pin: string; unpin: string; title: string };
}

const DRAWER_STYLE = { "--sidebar-width": "18rem" } as CSSProperties;

/**
 * The navigation drawer every app shares: a 288px libs/ui Sidebar with a brand row and pin
 * button, the app's navigation, and a footer. Pinned, it sits in the page's flex row; otherwise it
 * opens over the page in a Sheet with no scrim and closes when the pointer leaves it, unless
 * `holdOpen` says one of its menus is still open.
 */
export function LayoutAppDrawer({
	pinned,
	open,
	onOpenChange,
	onPinnedChange,
	holdOpen = false,
	brand,
	children,
	footer,
	labels,
}: LayoutAppDrawerProps) {
	const overlay = useRef<HTMLDivElement>(null);

	const close = () => {
		if (pinned || holdOpen) return;
		onOpenChange(false);
	};

	const drawer = (
		<SidebarProvider
			defaultOpen
			className="h-full min-h-0 w-full"
			style={DRAWER_STYLE}
		>
			<Sidebar
				collapsible="none"
				className="h-full gap-1 p-3"
				onMouseLeave={close}
				data-testid="sidebar"
			>
				<SidebarHeader data-testid="sidebar-header">
					<div className="flex w-full items-center gap-3">
						{brand}
						<Button
							type="button"
							variant="ghost"
							size="icon-sm"
							aria-label={pinned ? labels.unpin : labels.pin}
							aria-pressed={pinned}
							onClick={() => {
								onPinnedChange(!pinned);
								// unpinning drops the drawer back to closed, unless a menu holds it
								if (pinned && !holdOpen) onOpenChange(false);
							}}
							data-testid="sidebar-pin-btn"
						>
							<PanelLeftOpen />
						</Button>
					</div>
				</SidebarHeader>
				<SidebarSeparator />
				<SidebarContent data-testid="sidebar-content">
					{children}
				</SidebarContent>
				{footer ? (
					<>
						<SidebarSeparator />
						<SidebarFooter data-testid="sidebar-footer">
							{footer}
						</SidebarFooter>
					</>
				) : null}
			</Sidebar>
		</SidebarProvider>
	);

	if (pinned) {
		return (
			<aside
				className="relative z-10 flex h-full w-72 shrink-0 flex-col"
				data-testid="sidebar-pinned"
			>
				{drawer}
			</aside>
		);
	}

	return (
		<Sheet
			open={open}
			onOpenChange={(next) => {
				if (next) onOpenChange(true);
				else close();
			}}
		>
			<SheetContent
				aria-describedby={undefined}
				side="left"
				scrim={false}
				bare
				showCloseButton={false}
				ref={overlay}
				// Controlled, so Base UI has no trigger to return focus to: hand it back to the menu
				// button, unless something outside the drawer (search opening over it) already took it.
				finalFocus={() => {
					const active = document.activeElement;
					if (
						active &&
						active !== document.body &&
						!overlay.current?.contains(active)
					)
						return false;
					return (
						document.querySelector<HTMLElement>(
							"[data-slot=layout-app-menu-button]",
						) ?? true
					);
				}}
				className="w-72 max-w-none gap-0 p-0 data-[side=left]:inset-y-0 data-[side=left]:start-0 sm:max-w-none"
				data-testid="sidebar-overlay"
			>
				<SheetTitle className="sr-only">{labels.title}</SheetTitle>
				{drawer}
			</SheetContent>
		</Sheet>
	);
}
