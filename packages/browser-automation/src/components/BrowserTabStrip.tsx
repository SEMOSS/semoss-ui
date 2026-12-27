import { Plus, X } from "lucide-react";
import { Button } from "@semoss/ui/button";
import { Tooltip, TooltipContent, TooltipTrigger } from "@semoss/ui/tooltip";
import type { BrowserTabInfo, ConnectionState } from "../types/browserEvents";

interface BrowserTabStripProps {
	tabs: BrowserTabInfo[];
	activeTabId: string;
	connectionState: ConnectionState;
	isRecording: boolean;
	onSwitch: (tabId: string) => void;
	onClose: (tabId: string) => void;
	onNew: () => void;
}

export function BrowserTabStrip({
	tabs,
	activeTabId,
	connectionState,
	isRecording,
	onSwitch,
	onClose,
	onNew,
}: BrowserTabStripProps) {
	if (tabs.length === 0) return null;
	return (
		<div className="border-border bg-muted order-[-1] flex items-end gap-0.5 overflow-x-auto border-b px-1 pt-1">
			{tabs.map((tab) => {
				const active = tab.tabId === activeTabId;
				const label =
					tab.title.trim() ||
					(tab.url === "about:blank" ? "New tab" : tab.url) ||
					tab.tabId;
				const status =
					connectionState === "connected"
						? isRecording
							? {
									label: "Recording",
									dot: "bg-destructive",
								}
							: {
									label: "Live",
									dot: "bg-success",
								}
						: {
								label:
									connectionState === "connecting"
										? "Connecting"
										: "Disconnected",
								dot:
									connectionState === "connecting"
										? "animate-pulse bg-muted-foreground"
										: "bg-muted-foreground",
							};
				return (
					<div
						key={tab.tabId}
						className={`mb-[-1px] flex w-[210px] max-w-[80vw] shrink-0 items-center rounded-t-md border ${active ? "border-border border-b-card bg-card" : "border-transparent"}`}
					>
						{active && (
							<Tooltip>
								<TooltipTrigger
									render={
										<span
											className={`ml-2 size-2 shrink-0 rounded-full ${status.dot}`}
										/>
									}
								></TooltipTrigger>
								<TooltipContent>{status.label}</TooltipContent>
							</Tooltip>
						)}
						<Tooltip>
							<TooltipTrigger
								render={
									<Button
										variant="ghost"
										size="sm"
										onClick={() => onSwitch(tab.tabId)}
										className="min-w-0 flex-1 justify-start overflow-hidden px-2 font-normal"
									/>
								}
							>
								<span className="block min-w-0 truncate text-left">
									{label}
								</span>
							</TooltipTrigger>
							<TooltipContent>{tab.url || label}</TooltipContent>
						</Tooltip>
						{tabs.length > 1 && (
							<Tooltip>
								<TooltipTrigger
									render={
										<div className="mr-1 inline-flex" />
									}
								>
									<Button
										size="icon-sm"
										variant="ghost"
										aria-label={`Close ${label}`}
										disabled={isRecording}
										onClick={() => onClose(tab.tabId)}
										className="size-6"
									>
										<X className="size-3.5" />
									</Button>
								</TooltipTrigger>
								<TooltipContent>
									{isRecording
										? "Tab closing is unavailable while recording"
										: "Close tab"}
								</TooltipContent>
							</Tooltip>
						)}
					</div>
				);
			})}
			<Tooltip>
				<TooltipTrigger
					render={
						<Button
							size="icon-sm"
							variant="ghost"
							aria-label="Open new tab"
							disabled={connectionState !== "connected"}
							onClick={onNew}
							className="mb-1 shrink-0"
						/>
					}
				>
					<Plus className="size-4" />
				</TooltipTrigger>
				<TooltipContent>Open new tab</TooltipContent>
			</Tooltip>
		</div>
	);
}
