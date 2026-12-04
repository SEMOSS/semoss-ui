import { PanelLeftClose, PanelLeftOpen } from "lucide-react";
import type { Ref } from "react";
import { Link, useLocation } from "react-router";
import {
	Button,
	cn,
	Small,
	Tooltip,
	TooltipContent,
	TooltipTrigger,
} from "@semoss/ui/next";
import { AppLogo } from "@/components/common/app-logo";
import { lexicon } from "@/lib/lexicon";

/** The desktop shell's collapse button; mobile navigation has none. */
export interface NavigationToggle {
	ref?: Ref<HTMLButtonElement>;
	/** Id of the region the button shows and hides. */
	controls: string;
	onToggle: () => void;
}

interface CollaborationNavigationHeaderProps {
	/** Shows only the logo in compact navigation. */
	isCollapsed: boolean;
	/** Closes mobile navigation after returning home. */
	onNavigate?: () => void;
	toggle?: NavigationToggle;
}

/**
 * The app's logo and name, which are the way home: the navigation has no row
 * of its own for the home page. The sidebar's collapse button sits beside it.
 */
export function CollaborationNavigationHeader({
	isCollapsed,
	onNavigate,
	toggle,
}: CollaborationNavigationHeaderProps) {
	const { pathname } = useLocation();
	const toggleLabel = isCollapsed
		? "Expand navigation"
		: "Collapse navigation";
	const ToggleIcon = isCollapsed ? PanelLeftOpen : PanelLeftClose;
	return (
		<div
			className={cn(
				"flex min-h-8 items-center gap-2",
				isCollapsed && "flex-col justify-center gap-1",
			)}
		>
			{/* a fresh tooltip per rail state, as the navigation's links have */}
			<Tooltip key={String(isCollapsed)} disableHoverableContent={false}>
				<TooltipTrigger asChild>
					<Link
						to="/"
						onClick={onNavigate}
						aria-label={lexicon.app}
						aria-current={pathname === "/" ? "page" : undefined}
						className={cn(
							"hover:bg-sidebar-accent focus-visible:outline-ring aria-[current=page]:bg-sidebar-accent flex min-h-8 min-w-0 flex-1 items-center gap-2 rounded-lg px-2 py-0.5 focus-visible:outline-2 pointer-coarse:min-h-11",
							isCollapsed && "justify-center px-0",
						)}
					>
						<AppLogo />
						{!isCollapsed && (
							<Small className="truncate text-sm font-medium">
								{lexicon.app}
							</Small>
						)}
					</Link>
				</TooltipTrigger>
				{isCollapsed && (
					<TooltipContent side="right">{lexicon.app}</TooltipContent>
				)}
			</Tooltip>
			{toggle && (
				<Tooltip disableHoverableContent={false}>
					<TooltipTrigger asChild>
						<Button
							ref={toggle.ref}
							type="button"
							variant="ghost"
							size="icon-sm"
							className="text-muted-foreground shrink-0 pointer-coarse:size-11"
							aria-label={toggleLabel}
							aria-expanded={!isCollapsed}
							aria-controls={toggle.controls}
							onClick={toggle.onToggle}
						>
							<ToggleIcon
								aria-hidden="true"
								className="fill-primary/15 text-primary dark:brightness-125"
							/>
						</Button>
					</TooltipTrigger>
					<TooltipContent side="bottom">{toggleLabel}</TooltipContent>
				</Tooltip>
			)}
		</div>
	);
}
