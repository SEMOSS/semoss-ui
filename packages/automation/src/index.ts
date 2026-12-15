// Public surface for hosts that import this package directly instead of iframing it (e.g.
// `@semoss/client`'s automation workbench). The MCP/playground sidebar UI still loads this
// package as a standalone iframed app — see `src/App.tsx` and `src/main.tsx`.

export type {
	CreatedRestEngine,
	RestEngineDraft,
	RestEngineInfo,
} from "./api/automation-rest-engine";
export {
	createRestEngine,
	draftFromInfo as restEngineDraftFromInfo,
	emptyRestEngineDraft,
	getRestEngineInfo,
	sendSavedRestEngine,
	updateRestEngine,
	validateRestEngineDraft,
} from "./api/automation-rest-engine";
export { AgentRunDialog } from "./components/agent-run";
export { AutomationOutputModal } from "./components/automation-output-modal";
export type { AutomationWorkbenchContextValue } from "./components/automation-workbench-panels";
export {
	AutomationEditorPanel,
	AutomationInspectorPanel,
	AutomationTracePanel,
	AutomationWorkbenchContext,
	useAutomationWorkbenchContext,
} from "./components/automation-workbench-panels";
export type {
	AutomationCanvasHandle,
	AutomationCanvasProps,
} from "./components/canvas-editor/automation-canvas";
export { AutomationCanvas } from "./components/canvas-editor/automation-canvas-loader";
export { RestEngineEditor } from "./components/canvas-editor/forms/rest-engine-editor";
export type { PptxShapeSelection } from "./components/canvas-editor/pptx-pick-context";
export { InspectorTab } from "./components/canvas-editor/tabs/inspector-tab";
export type { AutomationTraceSnapshot } from "./components/canvas-editor/tabs/runs-tab";
export { RunsTab } from "./components/canvas-editor/tabs/runs-tab";
export type {
	AutomationNode,
	AutomationNodeTrace,
	AutomationRunDetail,
	AutomationRunSummary,
	AutomationToolContext,
} from "./domain/automation.types";
export type {
	AutomationImportOptions,
	AutomationImportResult,
} from "./domain/automation-import-export";
export {
	buildAutomationImportSaveAggregate,
	downloadAutomationExport,
	parseAutomationImportFile,
	parseAutomationImportFileAsync,
} from "./domain/automation-import-export";
export type {
	AutomationInspectorAction,
	AutomationInspectorSnapshot,
} from "./domain/automation-inspector";
export { downloadN8nExport } from "./domain/automation-to-n8n-adapter";
export { getVisibleRun } from "./domain/automation-visible-run";
export type {
	AutomationNodeGroup,
	AutomationWorkflowDocument,
} from "./domain/automation-workflow.types";
export type { AutomationNodeSources } from "./domain/automation-workflow-adapter";
export type {
	N8nImportConversion,
	N8nImportConversionInput,
	N8nImportConversionModel,
	N8nImportConversionResult,
} from "./domain/n8n-import-adapter";
export type { AutomationFlow } from "./features/flow-preview/automation-flow.types";
export type { AutomationFlowPreviewProps } from "./features/flow-preview/automation-flow-preview";
export { AutomationFlowPreview } from "./features/flow-preview/automation-flow-preview";
export { findPptxTemplateFile } from "./hooks/use-pptx-template-files";
