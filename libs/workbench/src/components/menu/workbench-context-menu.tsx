import { type FC, type ReactElement, useState } from "react";
import { ContextMenu, ContextMenuTrigger } from "@semoss/ui/context-menu";
import type { WorkbenchPanelId } from "../../types";
import { WorkbenchPanelMenuContent } from "./workbench-context-menu-content";

/**
 * One panel's right-click menu. Wraps the trigger surface (a tab or a border
 * header) — Base UI owns the contextmenu event (and long-press on touch), so
 * there is no store-held menu state. The body only mounts once the menu has
 * been opened, keeping the store reads off the render path of every idle tab;
 * after that Base UI itself portals the content only while open.
 */
export const WorkbenchPanelContextMenu: FC<{
	pid: WorkbenchPanelId;
	children: ReactElement;
}> = ({ pid, children }) => {
	const [everOpened, setEverOpened] = useState(false);
	return (
		<ContextMenu
			onOpenChange={(open) => {
				if (open) {
					setEverOpened(true);
				}
			}}
		>
			<ContextMenuTrigger render={children} />
			{everOpened ? <WorkbenchPanelMenuContent pid={pid} /> : null}
		</ContextMenu>
	);
};
