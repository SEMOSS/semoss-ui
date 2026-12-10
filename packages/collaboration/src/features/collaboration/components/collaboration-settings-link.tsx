import { Settings2 } from "lucide-react";
import { Link, useLocation } from "react-router";
import { buttonVariants } from "@semoss/ui/button";
import { Tooltip, TooltipContent, TooltipTrigger } from "@semoss/ui/tooltip";
import { cn } from "@semoss/ui/utils";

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
		// fresh per rail state, as the navigation links: a label hovered while expanded would show on collapse
		<Tooltip key={String(isCollapsed)}>
			<TooltipTrigger
				render={
					// a Link styled as the button, so it keeps its link role
					<Link
						to="/settings"
						onClick={onNavigate}
						aria-label="Settings"
						aria-current={isActive ? "page" : undefined}
						className={cn(
							buttonVariants({
								variant: "ghost",
								size: isCollapsed ? "icon-sm" : "sm",
							}),
							"min-h-8 w-full justify-start gap-2 px-2 text-xs font-normal has-[>svg]:px-2 pointer-coarse:min-h-11",
							isCollapsed &&
								"justify-center px-0 has-[>svg]:px-0",
							"text-muted-foreground aria-[current=page]:bg-sidebar-accent aria-[current=page]:text-sidebar-accent-foreground",
						)}
					/>
				}
			>
				<Settings2 aria-hidden="true" />
				{!isCollapsed && "Settings"}
			</TooltipTrigger>
			{isCollapsed && (
				<TooltipContent side="right">Settings</TooltipContent>
			)}
		</Tooltip>
	);
}
