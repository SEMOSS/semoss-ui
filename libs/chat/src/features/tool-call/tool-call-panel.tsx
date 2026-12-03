import { HammerIcon } from "lucide-react";
import { useTranslation } from "@semoss/i18n";
import type {
	WorkbenchPanelConfig,
	WorkbenchPanelProps,
} from "@semoss/workbench";
import { useWorkbenchControl, useWorkbenchPanel } from "@semoss/workbench";
import { useRoom } from "../room/room.context";
import { useRoomSelector } from "../room/use-room-selector";
import { ToolInspector } from "./inspector/tool-call-inspector";
import type { RoomToolParams } from "./tool-call-panel.types";
import { RoomToolControls } from "./tool-call-panel-controls";
import { ToolsView } from "./view/tool-call-views";

/**
 * One tool call, drawn by `ToolsView` or, with Show Details on, by
 * `ToolInspector`, with its controls registered on the panel's tab.
 */
const RoomToolPanel = ({ id }: WorkbenchPanelProps) => {
	const { config } = useWorkbenchPanel<RoomToolParams>(id);

	const room = useRoom();
	const { t } = useTranslation("tool");
	const toolId = config?.toolId;
	const tool = useRoomSelector(room, (current) =>
		toolId ? current.getTool(toolId) : null,
	);

	useWorkbenchControl(id, RoomToolControls);

	// `app` is empty for server tools (provider-executed) -- ToolsView
	// handles the routing internally.
	if (!config?.message || !config?.toolId) {
		return <div>{t("view.noTool")}</div>;
	}

	if (config.showsDetails && tool && !tool.json.server_tool) {
		return <ToolInspector tool={tool} />;
	}

	return (
		<ToolsView
			room={room}
			app={config.app}
			message={config.message}
			toolId={config.toolId}
		/>
	);
};

/** One tool call, opened into the room's Workspace; one tab per call. */
export const ROOM_TOOL_PANEL: WorkbenchPanelConfig<RoomToolParams> = {
	name: "Tool",
	icon: ({ className }) => <HammerIcon className={className} />,
	canRename: false,
	mount: "keepAlive",
	matches: (a, b) => a.toolId === b.toolId,
	content: RoomToolPanel,
};
