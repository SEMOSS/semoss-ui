import { createContext, useContext, useMemo } from "react";
import type {
	AutomationNodeTrace,
	AutomationRunDetail,
	AutomationRunSummary,
} from "../domain/automation.types";
import type { AutomationInspectorSnapshot } from "../domain/automation-inspector";
import { getVisibleRun } from "../domain/automation-visible-run";
import type { N8nImportConversionModel } from "../domain/n8n-import-adapter";
import type { AutomationCanvasHandle } from "./canvas-editor/automation-canvas";
import { AutomationCanvas } from "./canvas-editor/automation-canvas-loader";
import {
	PptxPickContext,
	type PptxShapeSelection,
} from "./canvas-editor/pptx-pick-context";
import { InspectorTab } from "./canvas-editor/tabs/inspector-tab";
import {
	type AutomationTraceSnapshot,
	RunsTab,
} from "./canvas-editor/tabs/runs-tab";

export interface AutomationWorkbenchContextValue {
	appId: string;
	readOnly: boolean;
	conversionModel?: N8nImportConversionModel;
	canvasRef: React.RefObject<AutomationCanvasHandle | null>;
	agentRunAutomationUpdate: AutomationRunDetail | null;
	onAgentRunTrace: (trace: AutomationNodeTrace | null) => void;
	onTraceChange: (snapshot: AutomationTraceSnapshot) => void;
	onInspectorChange: (snapshot: AutomationInspectorSnapshot) => void;
	onHistoryChanged: () => void;
	inspectorSnapshot: AutomationInspectorSnapshot | null;
	traceSnapshot: AutomationTraceSnapshot | null;
	activeRuns: AutomationRunSummary[];
	followedRunId: string | null;
	selectedRun: AutomationRunDetail | null;
	onRunsChange: (runs: AutomationRunSummary[]) => void;
	onViewRun: (run: AutomationRunDetail) => void;
	onExitHistoricalView: () => void;
	historyRefreshToken: number;
	onOpenOutput: (output: string) => void;
	onAskAssistant: (prompt: string) => void;
	onOpenPythonEditor: (nodeId: string, source: string) => void;
	/** Whether a node's compiled Python source is currently open in a real file editor tab. */
	isPythonFileOpen: (nodeId: string) => boolean;
	/** Switches the trace/run-details panel to the latest run, selected on this node. */
	onViewRunDetails: (stepId: string) => void;
	/** The node `onViewRunDetails` last asked to be focused, and a token bumped on every call
	 * so re-focusing the same node (after navigating away) still takes effect. */
	runDetailsFocusNodeId: string | null;
	runDetailsFocusToken: number;
	/** Set by the host when a shape is selected in an open PPTX panel. The
	 *  TemplatePptxForm uses this to add replacements when pick mode is active. */
	pptxShapeSelection: PptxShapeSelection | null;
	/** Opens a TemplatePPTX step's template in a PPTX panel and focuses the inspector, so
	 *  shapes can be picked from it. */
	onPickShapes: (templateFile: string) => void;
}

export const AutomationWorkbenchContext =
	createContext<AutomationWorkbenchContextValue | null>(null);

export function useAutomationWorkbenchContext(): AutomationWorkbenchContextValue {
	const context = useContext(AutomationWorkbenchContext);
	if (!context) {
		throw new Error(
			"Automation dock panels must render within AutomationWorkbench.",
		);
	}
	return context;
}

export const AutomationEditorPanel = () => {
	const context = useAutomationWorkbenchContext();
	return (
		<AutomationCanvas
			ref={context.canvasRef}
			appId={context.appId}
			readOnly={context.readOnly}
			onViewAgentRun={context.onAgentRunTrace}
			externalRunUpdate={context.agentRunAutomationUpdate}
			onTraceChange={context.onTraceChange}
			onInspectorChange={context.onInspectorChange}
			onHistoryChanged={context.onHistoryChanged}
			onExitHistoricalView={context.onExitHistoricalView}
			onAskAssistant={context.onAskAssistant}
		/>
	);
};

export const AutomationInspectorPanel = () => {
	const context = useAutomationWorkbenchContext();
	const snapshot = context.inspectorSnapshot;
	const { pptxShapeSelection, onPickShapes } = context;
	const runInsightId =
		getVisibleRun(context.traceSnapshot, context.selectedRun)
			?.executionInsightId ?? undefined;
	const pptxPick = useMemo(
		() => ({
			shapeSelection: pptxShapeSelection,
			onPickShapes,
			runInsightId,
		}),
		[pptxShapeSelection, onPickShapes, runInsightId],
	);
	return (
		<PptxPickContext.Provider value={pptxPick}>
			<InspectorTab
				appId={context.appId}
				description={snapshot?.description ?? ""}
				devMode={snapshot?.devMode ?? false}
				editingStep={snapshot?.editingStep ?? null}
				editingNodeGroup={snapshot?.editingNodeGroup ?? null}
				onPrepareSchedule={() =>
					context.canvasRef.current?.prepareSchedule() ??
					Promise.resolve(false)
				}
				upstreamVars={snapshot?.upstreamVars ?? []}
				scopeEntries={snapshot?.scopeEntries ?? []}
				stepRunStatus={snapshot?.stepRunStatus}
				stepRunError={snapshot?.stepRunError}
				readOnly={context.readOnly || Boolean(snapshot?.readOnly)}
				onDescriptionChange={(description) =>
					context.canvasRef.current?.applyInspectorAction({
						type: "update-description",
						description,
					})
				}
				onClose={() =>
					context.canvasRef.current?.applyInspectorAction({
						type: "close",
					})
				}
				onUpdate={(step) =>
					context.canvasRef.current?.applyInspectorAction({
						type: "update-step",
						step,
					})
				}
				onDelete={(stepId) =>
					context.canvasRef.current?.applyInspectorAction({
						type: "delete-step",
						stepId,
					})
				}
				onUpdateNodeGroup={(group) =>
					context.canvasRef.current?.applyInspectorAction({
						type: "update-node-group",
						group,
					})
				}
				onUngroupNodeGroup={(groupId) =>
					context.canvasRef.current?.applyInspectorAction({
						type: "delete-node-group",
						groupId,
					})
				}
				onOpenAssistant={() => context.onAskAssistant("")}
				onOpenPythonEditor={context.onOpenPythonEditor}
				pythonFileOpen={
					snapshot?.editingStep
						? context.isPythonFileOpen(snapshot.editingStep.id)
						: false
				}
				onViewRunDetails={context.onViewRunDetails}
			/>
		</PptxPickContext.Provider>
	);
};

export const AutomationTracePanel = () => {
	const context = useAutomationWorkbenchContext();
	const snapshot = context.traceSnapshot;
	return (
		<RunsTab
			appId={context.appId}
			devMode={context.inspectorSnapshot?.devMode ?? false}
			refreshToken={context.historyRefreshToken}
			running={snapshot?.running ?? false}
			latestRunStatus={snapshot?.latestRunStatus ?? null}
			aiRunSummary={snapshot?.aiRunSummary ?? null}
			generatingAiSummary={snapshot?.generatingAiSummary ?? false}
			steps={snapshot?.steps ?? []}
			results={snapshot?.results ?? []}
			executedDefinition={snapshot?.executedDefinition ?? null}
			activeRun={snapshot?.activeRun ?? null}
			activeRuns={context.activeRuns}
			followedRunId={context.followedRunId}
			selectedRun={context.selectedRun}
			onRunsChange={context.onRunsChange}
			onDismiss={() => undefined}
			onOpenOutput={context.onOpenOutput}
			onAskAssistant={context.onAskAssistant}
			onViewRun={context.onViewRun}
			onViewAgentRun={context.onAgentRunTrace}
			onExitHistoricalView={context.onExitHistoricalView}
			focusNodeId={context.runDetailsFocusNodeId}
			focusToken={context.runDetailsFocusToken}
		/>
	);
};
