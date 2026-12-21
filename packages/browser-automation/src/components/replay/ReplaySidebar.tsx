import { X } from "lucide-react";
import {
	Button,
	Tabs,
	TabsContent,
	TabsList,
	TabsTrigger,
} from "@semoss/ui/next";
import type { PlaybackController } from "../../hooks/usePlaybackController";
import type {
	RemoteBrowserRecordedStep,
	SelectedTextContext,
} from "../../types/browserEvents";
import { SelectedTextContextsPanel } from "../SelectedTextContextsPanel";
import { LoadedRecordingPanel } from "./LoadedRecordingPanel";
import { RecordedStepsPanel } from "./RecordedStepsPanel";
import { ReplayControlsPanel } from "./ReplayControlsPanel";

export type BrowserPanel = "steps" | "replay" | "context";
interface ReplaySidebarProps {
	panel: BrowserPanel;
	onPanelChange: (panel: BrowserPanel | null) => void;
	playback: PlaybackController;
	recordedSteps: RemoteBrowserRecordedStep[];
	isRecording: boolean;
	backgroundCapture?: boolean;
	isSaving: boolean;
	onSaveRecording: () => void;
	onStop: () => void;
	selectedTextContexts: SelectedTextContext[];
	onCopySelectedContext: (context: SelectedTextContext) => void;
	onDeleteSelectedContext: (contextId: string) => void;
	onSaveSelectedContext: (contextId: string, content: string) => void;
}

/** Shared contents for the docked panel and compact drawer. */
export function ReplaySidebar(props: ReplaySidebarProps) {
	return (
		<aside className="bg-card flex h-full min-h-0 flex-col">
			<div className="flex items-center justify-between px-4 py-2">
				<h2 className="text-sm font-semibold">Automation</h2>
				<Button
					aria-label="Close automation panel"
					variant="ghost"
					size="icon-sm"
					onClick={() => props.onPanelChange(null)}
				>
					<X />
				</Button>
			</div>
			<Tabs
				value={props.panel}
				onValueChange={(value) => {
					if (
						value === "steps" ||
						value === "replay" ||
						value === "context"
					)
						props.onPanelChange(value);
				}}
				className="min-h-0 flex-1"
			>
				<TabsList
					className="mx-3 flex w-auto shrink-0"
					aria-label="Automation"
				>
					<TabsTrigger value="steps">
						Steps {props.recordedSteps.length || ""}
					</TabsTrigger>
					<TabsTrigger value="replay">Replay</TabsTrigger>
					<TabsTrigger value="context">
						Context {props.selectedTextContexts.length || ""}
					</TabsTrigger>
				</TabsList>
				<TabsContent
					value="steps"
					className="flex min-h-0 flex-col data-[state=inactive]:hidden"
				>
					<div className="min-h-0 flex-1 overflow-auto">
						<RecordedStepsPanel
							steps={props.recordedSteps}
							isRecording={props.isRecording}
						/>
					</div>
					{props.isRecording && (
						<div className="flex justify-end gap-2 border-t p-3">
							<Button variant="outline" onClick={props.onStop}>
								{props.backgroundCapture ? "Pause" : "Stop"}
							</Button>
							<Button
								disabled={props.isSaving}
								onClick={props.onSaveRecording}
							>
								Save recording
							</Button>
						</div>
					)}
				</TabsContent>
				<TabsContent
					value="replay"
					className="flex min-h-0 flex-col overflow-auto data-[state=inactive]:hidden"
				>
					<div className="bg-card shrink-0">
						<ReplayControlsPanel playback={props.playback} />
					</div>
					{props.playback.loadedRecording && (
						<div className="min-h-32 overflow-auto">
							<LoadedRecordingPanel playback={props.playback} />
						</div>
					)}
				</TabsContent>
				<TabsContent
					value="context"
					forceMount
					className="min-h-0 overflow-auto data-[state=inactive]:hidden"
				>
					<SelectedTextContextsPanel
						contexts={props.selectedTextContexts}
						onCopy={props.onCopySelectedContext}
						onDelete={props.onDeleteSelectedContext}
						onSave={props.onSaveSelectedContext}
					/>
				</TabsContent>
			</Tabs>
		</aside>
	);
}
