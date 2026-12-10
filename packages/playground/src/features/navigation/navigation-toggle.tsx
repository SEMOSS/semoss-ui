import { PanelLeftIcon } from "lucide-react";
import { useTranslation } from "@semoss/i18n";
import { Button } from "@semoss/ui/button";
import { useSidebar } from "@semoss/ui/sidebar";
import { Tooltip, TooltipContent, TooltipTrigger } from "@semoss/ui/tooltip";

/** Keeps a visible desktop navigation toggle in both sidebar states. */
export function NavigationToggle() {
	const { t } = useTranslation("sidebar");
	const { open, isMobile, toggleSidebar } = useSidebar();
	const label = t(open ? "actions.closeSidebar" : "actions.openNavigation");

	if (isMobile) return null;

	return (
		<Tooltip>
			<TooltipTrigger
				render={
					<Button
						type="button"
						variant="ghost"
						size="icon-sm"
						className="text-sidebar-foreground hover:bg-sidebar-accent hover:text-sidebar-accent-foreground shrink-0"
						aria-label={label}
						aria-expanded={open}
						onClick={toggleSidebar}
					/>
				}
			>
				<PanelLeftIcon
					aria-hidden="true"
					className="rtl:-scale-x-100"
				/>
			</TooltipTrigger>
			<TooltipContent>{label}</TooltipContent>
		</Tooltip>
	);
}
