import { CopyIcon } from "lucide-react";
import { useEffect, useRef, useState } from "react";
import { useTranslation } from "@semoss/i18n";
import { Button } from "@semoss/ui/button";
import { Code } from "@semoss/ui/code";
import {
	Dialog,
	DialogContent,
	DialogHeader,
	DialogTitle,
} from "@semoss/ui/dialog";
import { toast } from "@semoss/ui/toast";
import { Tooltip, TooltipContent, TooltipTrigger } from "@semoss/ui/tooltip";
import { copyTextToClipboard } from "@semoss/utility/clipboard";
import type { RoomStore } from "@/stores";
import { BlockHeader } from "./block-header";

/**
 * Mermaid bakes fixed pixel width/height attributes and a max-width inline
 * style onto the root <svg> element. Those fight CSS sizing, so strip them
 * before storing — the viewBox is preserved, so aspect ratio stays correct.
 */
function normalizeMermaidSvg(svg: string): string {
	return svg
		.replace(/(<svg\b[^>]*?)\s+width="[^"]*"/i, "$1")
		.replace(/(<svg\b[^>]*?)\s+height="[^"]*"/i, "$1")
		.replace(/(<svg\b[^>]*?style="[^"]*?)max-width:[^;}"]*;?\s*/i, "$1");
}

interface MermaidBlockProps {
	code: string;
	isLoading?: boolean;
	room?: RoomStore;
}

export const MermaidBlock = ({ code, isLoading, room }: MermaidBlockProps) => {
	const { t } = useTranslation("chat");
	const [svg, setSvg] = useState<string | null>(null);
	const [isCollapsed, setIsCollapsed] = useState(false);
	const [isFullViewOpen, setIsFullViewOpen] = useState(false);
	const [isSavingToRoom, setIsSavingToRoom] = useState(false);
	const [isRaw, setIsRaw] = useState(false);
	const idRef = useRef(`mermaid-${Math.random().toString(36).slice(2)}`);

	useEffect(() => {
		// Don't attempt to render while the definition is still streaming —
		// incomplete syntax reliably throws inside mermaid.render().
		if (isLoading || !code.trim()) return;

		let cancelled = false;
		setSvg(null);

		import("mermaid")
			.then(({ default: mermaid }) => {
				const isDark =
					document.documentElement.classList.contains("dark");
				mermaid.initialize({
					startOnLoad: false,
					theme: isDark ? "dark" : "default",
				});
				return mermaid.render(idRef.current, code);
			})
			.then(({ svg: rendered }) => {
				if (!cancelled) setSvg(normalizeMermaidSvg(rendered));
			})
			.catch(() => {
				// svg stays null — showCode fallback renders the raw definition
			});

		return () => {
			cancelled = true;
		};
	}, [code, isLoading]);

	const saveInRoom = async () => {
		if (!room || !code) return;
		const filePath = `save-mermaid-response-${Date.now()}.mmd`;
		try {
			setIsSavingToRoom(true);
			await room.runRoomPixel(
				`SaveInsightAssets(filePath=[${JSON.stringify(filePath)}], content=["<encode>${code}</encode>"]);`,
				false,
				false,
			);
			toast.add({
				type: "success",
				title: t("notifications.savedInRoom", { filePath }),
			});
		} catch (error) {
			const message =
				error instanceof Error && error.message
					? error.message
					: "Error";

			toast.add({ type: "error", title: message });
		} finally {
			setIsSavingToRoom(false);
		}
	};

	// Show raw code while streaming, rendering, on error, or when user toggled Raw.
	const showCode = isLoading || !svg || isRaw;

	return (
		<>
			<div className="border-border bg-background relative overflow-hidden rounded-md border">
				<BlockHeader
					label="Mermaid"
					isCollapsed={isCollapsed}
					onToggleCollapse={() => setIsCollapsed((prev) => !prev)}
					collapseDisabled={!code}
				>
					<Button
						className="text-muted-foreground hover:text-foreground -my-1 h-6 px-2 text-xs"
						variant="ghost"
						size="sm"
						disabled={isLoading || !svg}
						onClick={() => setIsRaw((prev) => !prev)}
					>
						{isRaw ? t("response.diagram") : t("response.raw")}
					</Button>
					<Button
						className="text-muted-foreground hover:text-foreground -my-1 h-6 px-2 text-xs"
						variant="ghost"
						size="sm"
						disabled={!svg}
						onClick={() => setIsFullViewOpen(true)}
					>
						{t("response.fullView")}
					</Button>
					<Button
						className="text-muted-foreground hover:text-foreground -my-1 h-6 px-2 text-xs"
						variant="ghost"
						size="sm"
						disabled={!room || !code || isSavingToRoom}
						onClick={() => void saveInRoom()}
					>
						{isSavingToRoom
							? t("response.savingToRoom")
							: t("response.saveInRoom")}
					</Button>
					<Tooltip>
						<TooltipTrigger
							render={
								<Button
									className="text-muted-foreground hover:text-foreground -my-1 -me-2 h-6 gap-1 px-2 text-xs"
									variant="ghost"
									size="sm"
									disabled={!code}
									onClick={() =>
										void copyTextToClipboard(code, {
											onSuccess: () =>
												toast.add({
													type: "success",
													title: t(
														"notifications.copySuccess",
													),
												}),
											onError: (msg) =>
												toast.add({
													type: "error",
													title: msg,
												}),
										})
									}
								/>
							}
						>
							<CopyIcon className="size-3.5" />
							{t("response.copy")}
						</TooltipTrigger>
						<TooltipContent side="bottom">
							{t("response.copy")}
						</TooltipContent>
					</Tooltip>
				</BlockHeader>
				{!isCollapsed &&
					(showCode ? (
						<div className="p-3">
							<Code code={code} language="txt" />
						</div>
					) : (
						<div
							className="overflow-x-auto p-4 [&>svg]:h-auto [&>svg]:w-full"
							// mermaid.render() returns a sanitised SVG string
							// biome-ignore lint/security/noDangerouslySetInnerHtml: mermaid output is sanitized
							dangerouslySetInnerHTML={{ __html: svg }}
						/>
					))}
			</div>
			<Dialog open={isFullViewOpen} onOpenChange={setIsFullViewOpen}>
				<DialogContent className="h-dvh max-h-dvh w-dvw max-w-dvw grid-rows-[auto_1fr] overflow-hidden rounded-none border-0 p-3 sm:w-dvw sm:max-w-dvw">
					<DialogHeader>
						<DialogTitle>Mermaid</DialogTitle>
					</DialogHeader>
					<div className="relative h-full min-h-0 overflow-auto p-4 [&>div>svg]:h-auto [&>div>svg]:w-full">
						{svg && (
							<div
								// biome-ignore lint/security/noDangerouslySetInnerHtml: mermaid output is sanitized
								dangerouslySetInnerHTML={{ __html: svg }}
							/>
						)}
					</div>
				</DialogContent>
			</Dialog>
		</>
	);
};
