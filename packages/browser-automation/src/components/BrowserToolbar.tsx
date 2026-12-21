import {
	ArrowLeft,
	ArrowRight,
	Circle,
	Globe2,
	Play,
	RefreshCw,
	Send,
	Square,
} from "lucide-react";
import React, { useState } from "react";
import {
	Button,
	Input,
	Spinner,
	Tooltip,
	TooltipContent,
	TooltipTrigger,
} from "@semoss/ui/next";
import type { ConnectionState } from "../types/browserEvents";

interface BrowserToolbarProps {
	currentUrl: string;
	connectionState: ConnectionState;
	isCreating: boolean;
	isLoading: boolean;
	onStart: (url: string) => void;
	onNavigate: (url: string) => void;
	onBack: () => void;
	onForward: () => void;
	onReload: () => void;
	isRecording: boolean;
	recordingControlsDisabled: boolean;
	backgroundCapture?: boolean;
	onToggleRecording: () => void;
}

function ToolbarTip({
	label,
	children,
}: {
	label: string;
	children: React.ReactElement;
}) {
	return (
		<Tooltip>
			<TooltipTrigger asChild>{children as never}</TooltipTrigger>
			<TooltipContent>{label}</TooltipContent>
		</Tooltip>
	);
}

export const BrowserToolbar: React.FC<BrowserToolbarProps> = ({
	currentUrl,
	connectionState,
	isCreating,
	isLoading,
	onStart,
	onNavigate,
	onBack,
	onForward,
	onReload,
	isRecording,
	recordingControlsDisabled,
	backgroundCapture,
	onToggleRecording,
}) => {
	const [urlInput, setUrlInput] = useState(currentUrl);
	const isActive =
		connectionState === "connected" || connectionState === "connecting";

	const submit = () => {
		const target = urlInput.trim();
		if (!target) return;
		if (isActive) onNavigate(target);
		else onStart(target);
	};

	React.useEffect(() => {
		setUrlInput(currentUrl);
	}, [currentUrl]);

	return (
		<div className="flex min-w-0 flex-1 items-center gap-1 max-sm:contents">
			<div className="flex shrink-0 items-center">
				<ToolbarTip label="Back">
					<Button
						size="icon-sm"
						variant="ghost"
						disabled={!isActive || isLoading}
						aria-label="Back"
						onClick={onBack}
					>
						<ArrowLeft />
					</Button>
				</ToolbarTip>
				<ToolbarTip label="Forward">
					<Button
						size="icon-sm"
						variant="ghost"
						disabled={!isActive || isLoading}
						aria-label="Forward"
						onClick={onForward}
					>
						<ArrowRight />
					</Button>
				</ToolbarTip>
				<ToolbarTip label="Reload">
					<Button
						size="icon-sm"
						variant="ghost"
						disabled={!isActive || isLoading}
						aria-label="Reload"
						onClick={onReload}
					>
						<RefreshCw />
					</Button>
				</ToolbarTip>
			</div>

			<div className="bg-muted focus-within:border-ring focus-within:bg-background flex h-9 min-w-0 flex-1 items-center gap-1 rounded-full border border-transparent pr-1 pl-3">
				<Globe2 className="text-muted-foreground hidden size-4 shrink-0 sm:block" />
				<Input
					value={urlInput}
					onChange={(event) => setUrlInput(event.target.value)}
					onKeyDown={(event) => event.key === "Enter" && submit()}
					placeholder="https://example.com"
					aria-label="Browser URL"
					className="h-7 min-w-0 flex-1 border-0 bg-transparent px-1 shadow-none focus-visible:ring-0 dark:bg-transparent"
				/>
				<ToolbarTip label={isActive ? "Go" : "Start browser"}>
					<Button
						size="icon-sm"
						variant="ghost"
						className="rounded-full"
						aria-label={isActive ? "Go" : "Start browser"}
						disabled={isLoading || !urlInput.trim()}
						onClick={submit}
					>
						{isCreating || isLoading ? (
							<Spinner />
						) : isActive ? (
							<Send />
						) : (
							<Play />
						)}
					</Button>
				</ToolbarTip>
			</div>

			{backgroundCapture ? (
				<ToolbarTip
					label={
						isRecording
							? "Temporarily capturing steps. Save or pause in Browser options."
							: "Step capture paused"
					}
				>
					<span
						role="status"
						aria-label={
							isRecording
								? "Capturing steps"
								: "Step capture paused"
						}
						className="flex size-6 items-center justify-center"
					>
						<Circle
							className={
								isRecording
									? "text-destructive size-2 fill-current"
									: "text-muted-foreground size-2"
							}
						/>
					</span>
				</ToolbarTip>
			) : (
				<div className="flex shrink-0 items-center gap-1 pl-1 max-sm:mr-auto max-sm:pl-0">
					<ToolbarTip
						label={
							isRecording
								? "Stop recording future interactions"
								: "Start recording future interactions"
						}
					>
						<Button
							size="sm"
							variant="ghost"
							disabled={
								recordingControlsDisabled ||
								connectionState !== "connected"
							}
							onClick={onToggleRecording}
							aria-label={
								isRecording ? "Stop recording" : "Record"
							}
						>
							{isRecording ? (
								<Square className="text-destructive fill-current" />
							) : (
								<Circle className="fill-current" />
							)}
							<span className="inline">
								{isRecording ? "Stop" : "Record"}
							</span>
						</Button>
					</ToolbarTip>
				</div>
			)}
		</div>
	);
};
