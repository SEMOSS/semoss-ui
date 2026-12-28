import {
	ChevronDown,
	ChevronRight,
	FolderOpen,
	Pause,
	Play,
} from "lucide-react";
import { Badge } from "@semoss/ui/badge";
import { Button } from "@semoss/ui/button";
import {
	Select,
	SelectContent,
	SelectItem,
	SelectTrigger,
	SelectValue,
} from "@semoss/ui/select";
import { Spinner } from "@semoss/ui/spinner";
import type { PlaybackController } from "../../hooks/usePlaybackController";

export function ReplayControlsPanel({
	playback,
}: {
	playback: PlaybackController;
}) {
	return (
		<section className="border-border border-b">
			<div className="flex items-center gap-2 px-2 py-1.5">
				<Button
					size="icon-sm"
					variant="ghost"
					onClick={() =>
						playback.setControlsOpen(!playback.controlsOpen)
					}
					aria-label="Toggle replay controls"
				>
					{playback.controlsOpen ? <ChevronDown /> : <ChevronRight />}
				</Button>
				<span className="flex-1 text-sm font-semibold">
					Replay controls
				</span>
				{playback.isPaused && (
					<Badge
						variant="outline"
						className="border-warning text-warning"
					>
						Paused
					</Badge>
				)}
				{playback.isRunning && <Badge>Running</Badge>}
			</div>
			{playback.controlsOpen && (
				<div className="border-border flex flex-col gap-2 border-t p-2">
					<Select
						value={playback.project?.value ?? null}
						items={playback.projects}
						onValueChange={(value) =>
							playback.selectProject(
								playback.projects.find(
									(item) => item.value === value,
								) ?? null,
							)
						}
						disabled={playback.isLoadingProjects}
					>
						<SelectTrigger className="w-full">
							<SelectValue
								placeholder={
									playback.isLoadingProjects
										? "Loading projects..."
										: "Select project"
								}
							/>
						</SelectTrigger>
						<SelectContent>
							{playback.projects.map((item) => (
								<SelectItem key={item.value} value={item.value}>
									{item.label}
								</SelectItem>
							))}
						</SelectContent>
					</Select>
					<Select
						value={playback.selectedRecording ?? null}
						onValueChange={(value) =>
							playback.selectRecording(value ?? "")
						}
						disabled={!playback.project || playback.isLoadingFiles}
					>
						<SelectTrigger className="w-full">
							<SelectValue
								placeholder={
									playback.isLoadingFiles
										? "Loading recordings..."
										: playback.project
											? "Select recording"
											: "Select a project first"
								}
							/>
						</SelectTrigger>
						<SelectContent>
							{playback.files.map((file) => (
								<SelectItem key={file} value={file}>
									{file}
								</SelectItem>
							))}
						</SelectContent>
					</Select>
					<div className="grid grid-cols-[1fr_1fr_auto] gap-2">
						<Button
							size="sm"
							variant="outline"
							disabled={
								!playback.hasSession ||
								!playback.selectedRecording ||
								playback.isLoadingRecording ||
								playback.isRunning
							}
							onClick={() => void playback.load()}
						>
							{playback.isLoadingRecording ? (
								<Spinner />
							) : (
								<FolderOpen />
							)}
							Load
						</Button>
						<Button
							size="sm"
							disabled={
								!playback.loadedRecording || playback.isRunning
							}
							onClick={() => void playback.run()}
						>
							{playback.isRunning ? <Spinner /> : <Play />}
							{playback.isPaused
								? "Resume"
								: playback.loadedRecording
									? `Run ${playback.loadedStepCount}`
									: "Run"}
						</Button>
						<Button
							size="icon-sm"
							variant="outline"
							disabled={!playback.isRunning}
							onClick={() =>
								playback.requestPause(
									"Playback pause requested",
								)
							}
							aria-label="Pause replay"
						>
							<Pause />
						</Button>
					</div>
				</div>
			)}
		</section>
	);
}
