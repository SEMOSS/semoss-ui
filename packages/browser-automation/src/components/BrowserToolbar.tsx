import {
	ArrowLeft,
	ArrowRight,
	Circle,
	Play,
	RefreshCw,
	Save,
	Send,
} from "lucide-react";
import React, { useState } from "react";
import { Button } from "@semoss/ui/button";
import { Input } from "@semoss/ui/input";
import { Spinner } from "@semoss/ui/spinner";
import { Tooltip, TooltipContent, TooltipTrigger } from "@semoss/ui/tooltip";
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
	isSaving: boolean;
	canSaveRecording: boolean;
	onToggleRecording: () => void;
	onOpenSaveRecording: () => void;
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
			<TooltipTrigger render={children} />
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
	isSaving,
	canSaveRecording,
	onToggleRecording,
	onOpenSaveRecording,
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
		<div className="flex w-full min-w-0 flex-wrap items-center gap-1.5 xl:w-auto xl:flex-1 xl:flex-nowrap">
			<div className="border-border bg-muted/70 flex shrink-0 items-center gap-0.5 rounded-md border p-0.5">
				<ToolbarTip label="Back">
					<Button
						size="icon-sm"
						variant="ghost"
						disabled={!isActive || isLoading}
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
						onClick={onReload}
					>
						<RefreshCw />
					</Button>
				</ToolbarTip>
			</div>

			<div className="border-border bg-background focus-within:border-ring focus-within:ring-ring/25 flex h-9 min-w-40 flex-[1_1_16rem] items-center gap-1 rounded-md border px-1 shadow-inner focus-within:ring-2">
				<Input
					value={urlInput}
					onChange={(event) => setUrlInput(event.target.value)}
					onKeyDown={(event) => event.key === "Enter" && submit()}
					placeholder="https://example.com"
					aria-label="Browser URL"
					className="h-7 min-w-0 flex-1 border-0 bg-transparent shadow-none focus-visible:ring-0 focus-visible:ring-offset-0"
				/>
				<ToolbarTip label={isActive ? "Go" : "Start browser"}>
					<Button
						size="icon-sm"
						disabled={isLoading}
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

			<div className="border-border flex shrink-0 items-center gap-1.5 border-l pl-2">
				<ToolbarTip
					label={
						isRecording
							? "Stop recording future interactions"
							: "Start recording future interactions"
					}
				>
					<Button
						size="sm"
						variant={isRecording ? "destructive" : "outline"}
						disabled={connectionState !== "connected"}
						onClick={onToggleRecording}
						className={isRecording ? "shadow-md" : ""}
					>
						<Circle
							className={
								isRecording
									? "fill-current"
									: "text-destructive"
							}
						/>
						<span className="hidden sm:inline">
							{isRecording ? "RECORDING" : "Record"}
						</span>
					</Button>
				</ToolbarTip>
				<ToolbarTip label="Save recording to project recordings folder">
					<Button
						size="sm"
						variant="outline"
						disabled={!canSaveRecording || isSaving}
						onClick={onOpenSaveRecording}
					>
						{isSaving ? <Spinner /> : <Save />}
						<span className="hidden sm:inline">Save</span>
					</Button>
				</ToolbarTip>
			</div>
		</div>
	);
};
