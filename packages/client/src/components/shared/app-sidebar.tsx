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
	PanelLeftOpen,
	Puzzle,
	Settings,
	ShieldCheck,
	Sigma,
	Workflow,
} from "lucide-react";
import type React from "react";
import { useEffect, useState } from "react";
import { Link, matchPath, useLocation } from "react-router";
import { useConfig, useSession } from "@semoss/sdk/react";
import { Badge } from "@semoss/ui/badge";
import { Button } from "@semoss/ui/button";
import { Sheet, SheetContent, SheetTitle } from "@semoss/ui/sheet";
import {
	Sidebar as ShadcnSidebar,
	SidebarContent as ShadcnSidebarContent,
	SidebarFooter as ShadcnSidebarFooter,
	SidebarHeader as ShadcnSidebarHeader,
	SidebarGroup,
	SidebarGroupLabel,
	SidebarMenu,
	SidebarMenuButton,
	SidebarMenuItem,
	SidebarProvider,
	SidebarSeparator,
} from "@semoss/ui/sidebar";
import { formatToDataTestId } from "@semoss/utility/text";
import { Help } from "@/components/help/help";
import { usePage } from "@/hooks/use-page";
import { usePlatformTheme } from "@/hooks/use-platform-theme";
import { LogoutPopover } from "./logout-popover";

const CATALOG_ROUTES = [
	{
		text: "Apps",
		icon: <LayoutGrid className="size-4" />,
		route: "/app",
	},
	{
		text: "Model",
		icon: <Cpu className="size-4" />,
		route: "/model",
	},
	{
		text: "Database",
		icon: <Database className="size-4" />,
		route: "/database",
	},
	{
		text: "Vector",
		icon: <Bolt className="size-4" />,
		route: "/vector",
	},
	{
		text: "Function",
		icon: <Sigma className="size-4" />,
		route: "/function",
	},
	{
		text: "Storage",
		icon: <Archive className="size-4" />,
		route: "/storage",
	},
	{
		text: "Agents",
		icon: <Bot className="size-4" />,
		route: "/agent",
	},
	{
		text: "Skills",
		icon: <Puzzle className="size-4" />,
		route: "/skill",
	},
	{
		text: "Notebooks",
		icon: <NotebookText className="size-4" />,
		route: "/notebook",
	},
	{
		text: "Automations",
		icon: <Workflow className="size-4" />,
		route: "/automation",
	},
	{
		text: "Guardrail",
		icon: <ShieldCheck className="size-4" />,
		route: "/guardrail",
	},
];

const SIDEBAR_WIDTH = "18rem";

/**
 * The app's navigation: Home, the catalogs (hidden from non-admins when the
 * menu bar is admin only), Settings, Help and the account. Pinned, it sits
 * beside the page; otherwise it opens over the page and closes when the
 * pointer leaves it, unless one of its menus is open. The overlay is the libs/ui
 * Sidebar in a Sheet with no scrim: 288px wide, full height and flush left, so the
 * page stays visible behind it.
 */
export const Sidebar: React.FC = () => {
	const themeName = usePlatformTheme().name;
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

	function closeSidebar() {
		if (page.sidebar.pinned || isMenuOpen) {
			return;
		}
		page.closeSidebar();
	}

	function toggleSidebarPin() {
		if (page.sidebar.pinned) {
			page.unpinSidebar();
			closeSidebar();
			return;
		}

		page.pinSidebar();
	}

	const sidebarContent = (
		<SidebarProvider
			defaultOpen={true}
			className="h-full min-h-0 w-full"
			style={{ "--sidebar-width": SIDEBAR_WIDTH } as React.CSSProperties}
		>
			<ShadcnSidebar
				collapsible="none"
				className="h-full gap-1 p-3"
				onMouseLeave={() => closeSidebar()}
				data-testid="sidebar"
			>
				<ShadcnSidebarHeader data-testid="sidebar-header">
					<div className="flex w-full items-center gap-3">
						<span
							className="flex-1 truncate text-base font-semibold"
							data-testid="sidebar-theme-name"
						>
							{themeName}
						</span>
						<Button
							type="button"
							variant="ghost"
							size="icon-sm"
							aria-label={
								page.sidebar.pinned
									? "Unpin Sidebar"
									: "Pin Sidebar"
							}
							onClick={toggleSidebarPin}
							data-testid={"sidebar-pin-btn"}
						>
							<PanelLeftOpen />
						</Button>
					</div>
				</ShadcnSidebarHeader>

				<SidebarSeparator />
				<ShadcnSidebarContent data-testid="sidebar-content">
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
									<span className="flex shrink-0 items-center">
										<Home className="size-4" />
									</span>
									<span className="flex-1 truncate text-left">
										Home
									</span>
								</SidebarMenuButton>
							</SidebarMenuItem>
						</SidebarMenu>
					</SidebarGroup>

					<SidebarSeparator />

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
											<span className="flex shrink-0 items-center">
												{r.icon}
											</span>
											<span className="flex-1 truncate text-left">
												{r.text}
											</span>
											{r.route === "/automation" && (
												<Badge
													variant="outline"
													className="ms-1"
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

					<SidebarSeparator />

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
									<span className="flex shrink-0 items-center">
										<Settings className="size-4" />
									</span>
									<span className="flex-1 truncate text-left">
										Settings
									</span>
								</SidebarMenuButton>
							</SidebarMenuItem>
						</SidebarMenu>
					</SidebarGroup>
				</ShadcnSidebarContent>

				<SidebarSeparator />

				{/* Footer: Help / User / Logout */}
				<ShadcnSidebarFooter data-testid="sidebar-footer">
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
									<span className="flex shrink-0 items-center">
										<CircleUserRound className="size-4" />
									</span>
									<span className="flex-1 truncate text-left">
										{userName || ""}
									</span>
								</SidebarMenuButton>
							</LogoutPopover>
						</SidebarMenuItem>
					</SidebarMenu>
				</ShadcnSidebarFooter>
			</ShadcnSidebar>
		</SidebarProvider>
	);

	// Permanent sidebar (pinned): participates in flex layout
	if (page.sidebar.pinned) {
		return (
			<aside
				className="relative z-10 flex h-full w-72 shrink-0 flex-col"
				data-testid="sidebar-pinned"
			>
				{sidebarContent}
			</aside>
		);
	}

	// Temporary sidebar (not pinned): renders as an overlay Sheet
	return (
		<Sheet
			open={page.sidebar.open}
			onOpenChange={(open) => {
				if (!open && !isMenuOpen) {
					closeSidebar();
				}
			}}
		>
			<SheetContent
				aria-describedby={undefined}
				side="left"
				scrim={false}
				showCloseButton={false}
				className="w-72 max-w-none gap-0 rounded-none border-0 bg-transparent p-0 shadow-none backdrop-blur-none data-[side=left]:inset-y-0 data-[side=left]:start-0 sm:max-w-none"
				data-testid="sidebar-overlay"
			>
				<SheetTitle className="sr-only">Navigation</SheetTitle>
				{sidebarContent}
			</SheetContent>
		</Sheet>
	);
};
