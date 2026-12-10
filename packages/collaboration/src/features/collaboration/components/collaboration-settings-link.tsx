import { Settings2 } from "lucide-react";
import { Link, useLocation } from "react-router";
import {
	SidebarMenu,
	SidebarMenuButton,
	SidebarMenuItem,
} from "@semoss/ui/sidebar";

interface CollaborationSettingsLinkProps {
	/** Compact navigation shows only the settings icon. */
	isCollapsed: boolean;
	/** Closes the mobile navigation after selecting a destination. */
	onNavigate?: () => void;
}

/** One entry point for preferences and setup (filing, people, memory, sources). */
export function CollaborationSettingsLink({
	isCollapsed,
	onNavigate,
}: CollaborationSettingsLinkProps) {
	const { pathname } = useLocation();
	const isActive =
		pathname.startsWith("/settings") || pathname.startsWith("/brain");
	return (
		<SidebarMenu className={isCollapsed ? "items-center" : undefined}>
			<SidebarMenuItem>
				<SidebarMenuButton
					isActive={isActive}
					tooltip="Settings"
					render={
						// a Link in the row's place, so it keeps its link role
						<Link
							to="/settings"
							onClick={onNavigate}
							aria-label="Settings"
							aria-current={isActive ? "page" : undefined}
						/>
					}
				>
					<Settings2 aria-hidden="true" />
					{!isCollapsed && <span>Settings</span>}
				</SidebarMenuButton>
			</SidebarMenuItem>
		</SidebarMenu>
	);
}
