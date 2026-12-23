import { Plus, X } from "lucide-react";
import { useEffect, useRef } from "react";
import {
	Button,
	Tooltip,
	TooltipContent,
	TooltipTrigger,
} from "@semoss/ui/next";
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
	const activeTab = useRef<HTMLDivElement>(null);
	useEffect(() => {
		if (activeTabId)
			activeTab.current?.scrollIntoView({
				inline: "nearest",
				block: "nearest",
			});
	}, [activeTabId]);
	if (tabs.length === 0) return null;
	return (
		<div className="flex min-w-0 flex-1 items-center gap-1 overflow-x-auto">
			{tabs.map((tab) => {
				const active = tab.tabId === activeTabId;
				const label =
					tab.title.trim() ||
					(tab.url === "about:blank" ? "New tab" : tab.url) ||
					tab.tabId;
				return (
					<div
						key={tab.tabId}
						ref={active ? activeTab : null}
						className={`flex w-48 max-w-full shrink-0 items-center rounded-lg border max-sm:w-24 ${active ? "border-border bg-card shadow-sm" : "border-transparent"}`}
					>
						<Tooltip>
							<TooltipTrigger asChild>
								<Button
									variant="ghost"
									size="sm"
									aria-current={active ? "page" : undefined}
									onClick={() => onSwitch(tab.tabId)}
									className="min-w-0 flex-1 justify-start overflow-hidden px-2 font-normal"
								>
									<span className="block min-w-0 truncate text-left">
										{label}
									</span>
								</Button>
							</TooltipTrigger>
							<TooltipContent>{tab.url || label}</TooltipContent>
						</Tooltip>
						{tabs.length > 1 && (
							<Tooltip>
								<TooltipTrigger asChild>
									<div className="mr-1 inline-flex">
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
									</div>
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
				<TooltipTrigger asChild>
					<Button
						size="icon-sm"
						variant="ghost"
						aria-label="Open new tab"
						disabled={connectionState !== "connected"}
						onClick={onNew}
						className="shrink-0"
					>
						<Plus className="size-4" />
					</Button>
				</TooltipTrigger>
				<TooltipContent>Open new tab</TooltipContent>
			</Tooltip>
		</div>
	);
}
