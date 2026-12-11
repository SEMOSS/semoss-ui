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
import { useEffect, useState } from "react";
import { Link, matchPath, useLocation } from "react-router";
import { useConfig, useSession } from "@semoss/sdk/react";
import { LayoutAppBrand, LayoutAppDrawer } from "@semoss/shared";
import { Badge } from "@semoss/ui/badge";
import {
	SidebarGroup,
	SidebarGroupLabel,
	SidebarMenu,
	SidebarMenuButton,
	SidebarMenuItem,
	SidebarSeparator,
} from "@semoss/ui/sidebar";
import { formatToDataTestId } from "@semoss/utility/text";
import { Help } from "@/components/help/help";
import { usePage } from "@/hooks/use-page";
import { usePlatformTheme } from "@/hooks/use-platform-theme";
import { useThemeLogo } from "@/hooks/use-theme-logo";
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

/**
 * The client's navigation in the shared `LayoutAppDrawer`: Home, the catalogs (hidden from
 * non-admins when the menu bar is admin only), Settings, then Help and the account. The drawer
 * owns pinning, the overlay, and closing on pointer leave; the client's page store holds the state.
 */
export const Sidebar: React.FC = () => {
	const themeName = usePlatformTheme().name;
	const themeLogo = useThemeLogo() || undefined;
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

	return (
		<LayoutAppDrawer
			pinned={page.sidebar.pinned}
			open={page.sidebar.open}
			onOpenChange={(open) =>
				open ? page.openSidebar() : page.closeSidebar()
			}
			onPinnedChange={(pinned) =>
				pinned ? page.pinSidebar() : page.unpinSidebar()
			}
			holdOpen={isMenuOpen}
			labels={{
				pin: "Pin Sidebar",
				unpin: "Unpin Sidebar",
				title: "Navigation",
			}}
			brand={
				<div className="flex-1" data-testid="sidebar-theme-name">
					<LayoutAppBrand name={themeName} logo={themeLogo} />
				</div>
			}
			footer={
				<SidebarMenu aria-label="user navigation">
					<Help onOpenChange={setIsHelpMenuOpen} />
					<SidebarMenuItem>
						<LogoutPopover onOpenChange={setIsLogoutPopoverOpen}>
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
			}
		>
			<SidebarGroup>
				<SidebarMenu aria-label="main navigation">
					<SidebarMenuItem>
						<SidebarMenuButton
							isActive={!!matchPath("/", pathname)}
							data-testid={formatToDataTestId("sidebar-home-btn")}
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
										!!matchPath(`${r.route}/*`, pathname)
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
							isActive={!!matchPath("/settings/*", pathname)}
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
		</LayoutAppDrawer>
	);
};
