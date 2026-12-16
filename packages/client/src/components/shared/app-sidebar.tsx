import {
	Archive,
	Bolt,
	Bot,
	CircleUserRound,
	Cpu,
	Database,
	Home,
	LayoutGrid,
	NotebookText,
	Puzzle,
	Settings,
	ShieldCheck,
	Sigma,
	Workflow,
} from "lucide-react";
import type React from "react";
import { type CSSProperties, useEffect, useRef, useState } from "react";
import { Link, matchPath, useLocation } from "react-router";
import { useConfig, useSession } from "@semoss/sdk/react";
import { LayoutAppBrand, usePlatformTheme } from "@semoss/shared";
import { Badge } from "@semoss/ui/badge";
import { Sheet, SheetContent, SheetTitle } from "@semoss/ui/sheet";
import {
	SidebarContent,
	SidebarFooter,
	SidebarGroup,
	SidebarGroupLabel,
	SidebarHeader,
	SidebarMenu,
	SidebarMenuButton,
	SidebarMenuItem,
	SidebarPinButton,
	SidebarProvider,
	Sidebar as SidebarRoot,
} from "@semoss/ui/sidebar";
import { formatToDataTestId } from "@semoss/utility/text";
import { Help } from "@/components/help/help";
import { usePage } from "@/hooks/use-page";
import { LogoutPopover } from "./logout-popover";

/** The drawer is 288px wide, set on its provider. */
const DRAWER_STYLE = { "--sidebar-width": "18rem" } as CSSProperties;

const CATALOG_ROUTES = [
	{
		text: "Apps",
		icon: <LayoutGrid />,
		route: "/app",
	},
	{
		text: "Model",
		icon: <Cpu />,
		route: "/model",
	},
	{
		text: "Database",
		icon: <Database />,
		route: "/database",
	},
	{
		text: "Vector",
		icon: <Bolt />,
		route: "/vector",
	},
	{
		text: "Function",
		icon: <Sigma />,
		route: "/function",
	},
	{
		text: "Storage",
		icon: <Archive />,
		route: "/storage",
	},
	{
		text: "Agents",
		icon: <Bot />,
		route: "/agent",
	},
	{
		text: "Skills",
		icon: <Puzzle />,
		route: "/skill",
	},
	{
		text: "Notebooks",
		icon: <NotebookText />,
		route: "/notebook",
	},
	{
		text: "Automations",
		icon: <Workflow />,
		route: "/automation",
	},
	{
		text: "Guardrail",
		icon: <ShieldCheck />,
		route: "/guardrail",
	},
];

/**
 * The client's navigation in its own drawer, pinned beside the page or opened over it: Home, the catalogs (hidden from
 * non-admins when the menu bar is admin only), Settings, then Help and the account. The drawer
 * owns pinning, the overlay, and closing on pointer leave; the client's page store holds the state.
 */
export const Sidebar: React.FC = () => {
	const { brand } = usePlatformTheme<"client">();
	const themeName = brand.name;
	const adminOnlyViewMenuBarFlag = useConfig(
		(state) => state.config?.adminOnlyViewMenuBarFlag ?? false,
	);
	const isAdmin = useSession((state) => state.user?.isAdmin === true);
	const userName = useSession((state) => state.user?.name ?? "");
	const page = usePage();

	const { pathname } = useLocation();

	const [viewSidebar, setViewSidebar] = useState(false);
	const [isLogoutPopoverOpen, setIsLogoutPopoverOpen] = useState(false);
	const [isHelpMenuOpen, setIsHelpMenuOpen] = useState(false);
	const isMenuOpen = isLogoutPopoverOpen || isHelpMenuOpen;

	useEffect(() => {
		if (isAdmin) {
			setViewSidebar(true);
		} else if (!isAdmin && !adminOnlyViewMenuBarFlag) {
			setViewSidebar(true);
		}
	}, [isAdmin, adminOnlyViewMenuBarFlag]);

	const overlay = useRef<HTMLDivElement>(null);
	const canPin = page.canPinSidebar;
	const pinned = page.sidebar.pinned;
	const open = page.sidebar.open;
	const onOpenChange = (open) =>
		open ? page.openSidebar() : page.closeSidebar();
	const onPinnedChange = (pinned) =>
		pinned ? page.pinSidebar() : page.unpinSidebar();
	const holdOpen = isMenuOpen;
	const labels = {
		pin: "Pin Sidebar",
		unpin: "Unpin Sidebar",
		title: "Navigation",
	};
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
			<SidebarRoot
				collapsible="none"
				className="h-full gap-1 p-3"
				onMouseLeave={close}
				data-testid="sidebar"
			>
				<SidebarHeader data-testid="sidebar-header">
					<div className="flex w-full items-center gap-3">
						{
							<div
								className="flex-1"
								data-testid="sidebar-theme-name"
							>
								<LayoutAppBrand
									name={themeName}
									logo={brand.logo}
								/>
							</div>
						}
						{canPin && (
							<SidebarPinButton
								pinned={pinned}
								labels={labels}
								onPinnedChange={(next) => {
									onPinnedChange(next);
									// unpinning drops the drawer back to closed, unless a menu holds it
									if (!next && !holdOpen) onOpenChange(false);
								}}
								data-testid="sidebar-pin-btn"
							/>
						)}
					</div>
				</SidebarHeader>
				<SidebarContent data-testid="sidebar-content">
					<SidebarGroup>
						<SidebarMenu aria-label="main navigation">
							<SidebarMenuItem>
								<SidebarMenuButton
									isActive={!!matchPath("/", pathname)}
									data-testid={formatToDataTestId(
										"sidebar-home-btn",
									)}
									render={
										<Link
											to={"/"}
											aria-label={"Home"}
											className="text-inherit no-underline"
										/>
									}
								>
									<Home />
									<span>Home</span>
								</SidebarMenuButton>
							</SidebarMenuItem>
						</SidebarMenu>
					</SidebarGroup>

					{/* Catalog navigation */}
					{viewSidebar ? (
						<SidebarGroup>
							<SidebarGroupLabel data-testid="sidebar-catalog-label">
								Catalog
							</SidebarGroupLabel>
							<SidebarMenu aria-label="catalog navigation">
								{CATALOG_ROUTES.map((r) => (
									<SidebarMenuItem key={r.route}>
										<SidebarMenuButton
											isActive={
												!!matchPath(
													`${r.route}/*`,
													pathname,
												)
											}
											data-testid={formatToDataTestId(
												`sidebar-${r.text}-btn`,
											)}
											render={
												<Link
													to={r.route}
													aria-label={r.text}
													className="text-inherit no-underline"
												/>
											}
										>
											{r.icon}
											<span>{r.text}</span>
											{r.route === "/automation" && (
												<Badge
													variant="outline"
													className="ms-auto"
												>
													BETA
												</Badge>
											)}
										</SidebarMenuButton>
									</SidebarMenuItem>
								))}
							</SidebarMenu>
						</SidebarGroup>
					) : null}

					{/* Settings */}
					<SidebarGroup className="flex-1">
						<SidebarMenu>
							<SidebarMenuItem>
								<SidebarMenuButton
									isActive={
										!!matchPath("/settings/*", pathname)
									}
									data-testid={formatToDataTestId(
										"sidebar-settings-btn",
									)}
									render={
										<Link
											to={"/settings"}
											aria-label={"Settings"}
											className="text-inherit no-underline"
										/>
									}
								>
									<Settings />
									<span>Settings</span>
								</SidebarMenuButton>
							</SidebarMenuItem>
						</SidebarMenu>
					</SidebarGroup>
				</SidebarContent>
				<SidebarFooter data-testid="sidebar-footer">
					{
						<SidebarMenu aria-label="user navigation">
							<Help onOpenChange={setIsHelpMenuOpen} />
							<SidebarMenuItem>
								<LogoutPopover
									onOpenChange={setIsLogoutPopoverOpen}
								>
									<SidebarMenuButton
										aria-label="Account options"
										data-testid={formatToDataTestId(
											"sidebar-login-btn",
										)}
									>
										<CircleUserRound />
										<span>{userName || ""}</span>
									</SidebarMenuButton>
								</LogoutPopover>
							</SidebarMenuItem>
						</SidebarMenu>
					}
				</SidebarFooter>
			</SidebarRoot>
		</SidebarProvider>
	);
	// pinned, the drawer sits in the page; otherwise it opens over the page with no scrim and closes
	// when the pointer leaves it, unless a menu of its own is open
	const shell = pinned ? (
		<aside
			className="relative z-10 flex h-full w-72 shrink-0 flex-col"
			data-testid="sidebar-pinned"
		>
			{drawer}
		</aside>
	) : (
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
				// Focus lands on the drawer itself, not its first control: the Pin button's tooltip opens on focus, which
				// made the first Escape close the tooltip and only the second close the drawer.
				initialFocus={() => overlay.current}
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
	return shell;
};
