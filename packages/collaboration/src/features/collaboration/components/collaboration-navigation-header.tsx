import { PanelLeftClose, PanelLeftOpen } from "lucide-react";
import type { Ref } from "react";
import { Link, useLocation } from "react-router";
import { Button } from "@semoss/ui/button";
import { Tooltip, TooltipContent, TooltipTrigger } from "@semoss/ui/tooltip";
import { cn } from "@semoss/ui/utils";
import semossMark from "@/assets/img/semoss-mark-green.svg";
import { lexicon } from "@/lib/lexicon";

const [nameStart, dot, ...nameEnd] = lexicon.app.split(/(\.)/);

/** The desktop shell's collapse button; mobile navigation has none. */
export interface NavigationToggle {
	ref?: Ref<HTMLButtonElement>;
	/** Id of the region the button shows and hides. */
	controls: string;
	onToggle: () => void;
}

interface CollaborationNavigationHeaderProps {
	/** Shows the SEMOSS mark alone in compact navigation. */
	isCollapsed: boolean;
	/** Closes mobile navigation after returning home. */
	onNavigate?: () => void;
	toggle?: NavigationToggle;
}

/** The SEMOSS mark and app name link home beside the sidebar toggle. */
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
			<Tooltip key={String(isCollapsed)}>
				<TooltipTrigger
					render={
						<Link
							to="/"
							onClick={onNavigate}
							aria-label={lexicon.app}
							aria-current={pathname === "/" ? "page" : undefined}
							className={cn(
								"focus-visible:outline-ring flex min-h-8 min-w-0 flex-1 items-center gap-2 rounded-lg px-2 py-0.5 focus-visible:outline-2 pointer-coarse:min-h-11",
								isCollapsed &&
									"justify-center self-stretch px-0",
							)}
						>
							<img
								src={semossMark}
								alt=""
								width={24}
								height={28}
								className="h-6 w-auto shrink-0"
							/>
							{!isCollapsed && (
								<span className="text-xl leading-none font-semibold tracking-tight">
									{nameStart}
									<span className="text-success text-3xl leading-0 font-semibold">
										{dot}
									</span>
									{nameEnd.join("")}
								</span>
							)}
						</Link>
					}
				/>
				{isCollapsed && (
					<TooltipContent side="right">{lexicon.app}</TooltipContent>
				)}
			</Tooltip>
			{toggle && (
				<Tooltip>
					<TooltipTrigger
						render={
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
						}
					/>
					<TooltipContent side="bottom">{toggleLabel}</TooltipContent>
				</Tooltip>
			)}
		</div>
	);
}
