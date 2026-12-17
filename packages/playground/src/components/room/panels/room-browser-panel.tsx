import { Globe2 } from "lucide-react";
import { useCallback, useContext } from "react";
import type {
	WorkbenchPanelConfig,
	WorkbenchPanelProps,
} from "@semoss/workbench";
import { BrowserWorkspaceContext } from "@/features/browser-workspace/browser-workspace-context";
import type { BrowserPanelConfig } from "@/features/browser-workspace/browser-workspace-route";

function RoomBrowserPanel({ id }: WorkbenchPanelProps) {
	const attach = useContext(BrowserWorkspaceContext);
	const ref = useCallback(
		(node: HTMLDivElement | null) => {
			attach(id, node);
		},
		[attach, id],
	);
	return (
		<div
			ref={ref}
			className="relative size-full min-h-0 min-w-0 overflow-hidden"
		/>
	);
}

/** Holds one website tab in the room's main Workbench group. */
export const ROOM_BROWSER_PANEL: WorkbenchPanelConfig<BrowserPanelConfig> = {
	name: "Browser",
	icon: ({ className }) => <Globe2 className={className} />,
	content: RoomBrowserPanel,
	matches: (left, right) =>
		left.toolId === right.toolId &&
		(!right.tabId || left.tabId === right.tabId),
	canDrag: false,
	canSplitTab: false,
	canMaximize: false,
	canRename: false,
};
