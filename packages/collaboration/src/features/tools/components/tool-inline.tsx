import { ToolViewProvider, useToolView } from "@semoss/shared";
import { pendingActionToolId } from "@/features/messages/utils/thread-items";
import { useToolUiUrl } from "../api/use-tool-ui-url";
import { useToolWorkbench } from "../tool-workbench.context";
import { collaborationToolViewUri } from "../views/collaboration-tool-catalog";
import { ComponentToolView } from "../views/component-tool-view";
import { TOOL_VIEW_LIBRARIES } from "../views/tool-view-libraries";
import { ToolContentBody } from "./tool-content-body";

function ToolInlineContent({ toolId }: { toolId: string }) {
	const { tools, pendingApprovals } = useToolWorkbench();
	const storedTool = tools[toolId];
	const uiUrl = useToolUiUrl(storedTool);
	const tool = storedTool ? { ...storedTool, uiUrl } : undefined;
	const viewUri = tool ? collaborationToolViewUri(tool) : undefined;
	const isA2uiSurface =
		Boolean(viewUri?.startsWith("component://a2ui/surface")) &&
		tool?.status !== "FAILED";
	const view = useToolView(isA2uiSurface ? viewUri : undefined);
	const pendingAction = pendingApprovals.find(
		(action) => pendingActionToolId(action) === toolId,
	);

	if (isA2uiSurface && tool && view) {
		return (
			<div className="bg-background max-h-[44rem] overflow-y-auto border-t">
				<ComponentToolView
					key={pendingAction?.actionId ?? tool.id}
					tool={tool}
					view={view}
					action={pendingAction}
					fallback={
						<div className="h-80 min-h-64 overflow-hidden sm:h-96">
							<ToolContentBody toolId={toolId} />
						</div>
					}
				/>
			</div>
		);
	}

	return (
		<div className="h-80 min-h-64 overflow-hidden border-t sm:h-96">
			<ToolContentBody toolId={toolId} />
		</div>
	);
}

/** Bounded transcript location for the same tool content used by the dock. */
export function ToolInline({ toolId }: { toolId: string }) {
	return (
		<ToolViewProvider libraries={TOOL_VIEW_LIBRARIES}>
			<ToolInlineContent key={toolId} toolId={toolId} />
		</ToolViewProvider>
	);
}
