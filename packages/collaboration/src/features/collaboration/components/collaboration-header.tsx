import { Search } from "lucide-react";
import type { CSSProperties, ReactNode, Ref } from "react";
import { LayoutAppBar } from "@semoss/shared";
import { Button } from "@semoss/ui/button";
import { Kbd } from "@semoss/ui/kbd";
import { cn } from "@semoss/ui/utils";
import { useDashboard } from "@/features/dashboard/dashboard.context";

interface CollaborationHeaderProps {
	/** The bar's start before the room controls: the menu button and brand while the drawer is not pinned. */
	start?: ReactNode;
	/** The room's title renders here, in the bar's centre, while retaining its conversation context. */
	roomMainRef: Ref<HTMLDivElement>;
	/** The room's actions and workbench toggle render here, at the bar's end. */
	roomEndRef: Ref<HTMLDivElement>;
	/** Measured conversation width when the desktop workbench fills the shell. */
	conversationWidth?: number;
	/** The page scrolls with the header and draws behind it. */
	isOverPage?: boolean;
}

/**
 * The shared `LayoutAppBar` above every page and pane: no fill and no blur at any width. Its start
 * holds the menu button and the room's own controls; its end holds Search.
 */
export function CollaborationHeader({
	start,
	roomMainRef,
	roomEndRef,
	conversationWidth,
	isOverPage = false,
}: CollaborationHeaderProps) {
	const { setIsSearchOpen, searchReturnFocus } = useDashboard();
	return (
		<LayoutAppBar
			className={cn(
				"@container/workspace-header",
				conversationWidth !== undefined &&
					"md:absolute md:inset-s-0 md:top-0 md:z-10 md:w-(--conversation-width)",
				isOverPage && "relative z-10",
			)}
			style={
				conversationWidth === undefined
					? undefined
					: ({
							"--conversation-width": `${conversationWidth}px`,
						} as CSSProperties)
			}
			start={
				<>
					{start}
					<Button
						type="button"
						variant="secondary"
						aria-label="Search"
						className="text-muted-foreground size-11 shrink-0 gap-2 rounded-full px-0 font-normal @2xl/workspace-header:h-9 @2xl/workspace-header:w-48 @2xl/workspace-header:min-w-0 @2xl/workspace-header:shrink @2xl/workspace-header:justify-start @2xl/workspace-header:px-4 @4xl/workspace-header:w-90 pointer-coarse:@2xl/workspace-header:min-h-11"
						onClick={(event) => {
							searchReturnFocus.current = event.currentTarget;
							setIsSearchOpen(true);
						}}
					>
						<Search aria-hidden="true" className="shrink-0" />
						<span className="hidden truncate @2xl/workspace-header:inline">
							Search
							<span className="hidden @4xl/workspace-header:inline">
								{" "}
								your work, chats, and more
							</span>
						</span>
						{/* the palette opens on either key; show the one this keyboard has */}
						<Kbd className="ms-auto hidden @6xl/workspace-header:inline-flex">
							{/Mac|iPhone|iPad/.test(navigator.userAgent)
								? "⌘K"
								: "Ctrl K"}
						</Kbd>
					</Button>
				</>
			}
			main={
				<div
					ref={roomMainRef}
					className="flex min-w-0 items-center justify-center gap-1 empty:hidden @2xl/workspace-header:gap-2"
				/>
			}
			end={
				<div
					ref={roomEndRef}
					className="flex shrink-0 items-center gap-1"
				/>
			}
		/>
	);
}
