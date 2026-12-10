import type { FC } from "react";
import { Badge } from "@semoss/ui/badge";
import { Button } from "@semoss/ui/button";
import {
	Drawer,
	DrawerContent,
	DrawerDescription,
	DrawerHeader,
	DrawerTitle,
} from "@semoss/ui/drawer";
import { Item, ItemActions, ItemContent, ItemTitle } from "@semoss/ui/item";
import { ScrollArea } from "@semoss/ui/scroll-area";
import { Muted } from "@semoss/ui/typography";
import { cn } from "@semoss/ui/utils";
import { useWorkbench } from "../../hooks/use-workbench";
import type { WorkbenchBorderSlot } from "../../types";
import { resolveBorderSlot } from "../../utility/workbench-border-slot";

interface WorkbenchMobileDrawerProps {
	open: boolean;
	onOpenChange: (open: boolean) => void;
	/**
	 * The shell's combined toolbar slots, including its top-level menus.
	 */
	actionsSlot?: WorkbenchBorderSlot;
}

/**
 * The mobile shell's bottom drawer: the workbench's toolbar actions, then every
 * open panel as a row that switches to it.
 *
 * Mobile-only by construction — `WorkbenchMobile` renders it, not the shell, so
 * it does not exist on desktop, where the rails and tab strips already cover
 * picking a panel. Its open state is that view's `useState`, deliberately not
 * layout-store state: nothing else can open it.
 */
export const WorkbenchMobileDrawer: FC<WorkbenchMobileDrawerProps> = ({
	open,
	onOpenChange,
	actionsSlot,
}) => {
	const actions = useWorkbench((s) => s.layout.actions);
	const stacks = useWorkbench((s) => s.layout.stacks);
	const panels = useWorkbench((s) => s.layout.panels);
	const mobileActivePanelId = useWorkbench(
		(s) => s.layout.mobileActivePanelId,
	);

	const slotContent = resolveBorderSlot(actionsSlot, {
		side: "left",
		vertical: false,
		open: false,
		panelIds: [],
		onNavigate: () => onOpenChange(false),
	});
	const showActions = Boolean(slotContent);

	return (
		<Drawer open={open} onOpenChange={onOpenChange}>
			<DrawerContent
				data-testid="workbench-mobile-drawer"
				className="pb-[env(safe-area-inset-bottom)]"
			>
				<DrawerHeader>
					<DrawerTitle>Panels</DrawerTitle>
					<DrawerDescription>
						Actions and every panel in this workbench.
					</DrawerDescription>
				</DrawerHeader>
				<ScrollArea className="min-h-0 flex-1">
					<div className="flex flex-col gap-5 p-4">
						{showActions ? (
							<div>
								<Muted className="text-base">Actions</Muted>
								<div className="mt-2 flex flex-wrap items-center justify-center gap-2 [&_button]:min-h-11 [&_button]:min-w-11 [&_svg]:size-4">
									{slotContent}
								</div>
							</div>
						) : null}
						<div>
							<Muted className="text-base">Open</Muted>
							<ul className="mt-2 flex flex-col gap-1">
								{stacks.flatMap((stack) =>
									stack.panelIds.map((pid) => {
										const isActive =
											pid === mobileActivePanelId;

										return (
											<li key={pid}>
												{/* the whole row is the tap
												    target — a phone has no
												    room for a second control
												    per panel */}
												<Item
													render={
														<Button
															variant="ghost"
															type="button"
															data-testid={`workbench-mobile-drawer-panel-${pid}`}
															aria-current={
																isActive
																	? "true"
																	: undefined
															}
															className={cn(
																"h-auto w-full justify-start text-start",
																isActive &&
																	"bg-accent",
															)}
															onClick={() => {
																actions.activatePanel(
																	{
																		kind: stack.kind,
																		id: stack.id,
																	},
																	pid,
																);
																onOpenChange(
																	false,
																);
															}}
														/>
													}
													size="sm"
												>
													<ItemContent className="min-w-0">
														<ItemTitle className="w-full truncate">
															{panels[pid]?.name}
														</ItemTitle>
													</ItemContent>
													<ItemActions>
														<Badge variant="secondary">
															{stack.label}
														</Badge>
													</ItemActions>
												</Item>
											</li>
										);
									}),
								)}
							</ul>
						</div>
					</div>
				</ScrollArea>
			</DrawerContent>
		</Drawer>
	);
};
