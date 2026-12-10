import { Search } from "lucide-react";
import type { CSSProperties, ReactNode, Ref } from "react";
import { Button } from "@semoss/ui/button";
import { Kbd } from "@semoss/ui/kbd";
import { cn } from "@semoss/ui/utils";
import { useDashboard } from "@/features/dashboard/dashboard.context";

interface CollaborationHeaderProps {
	/** The shell owns the mobile navigation drawer lifecycle. */
	children: ReactNode;
	/** Room controls render here while retaining their conversation context. */
	roomControlsRef: Ref<HTMLDivElement>;
	/** Measured conversation width when the desktop workbench fills the shell. */
	conversationWidth?: number;
	/** The page scrolls with the header and draws behind it on desktop; the header stays pinned on smaller screens. */
	isOverPage?: boolean;
}

/** Persistent workspace controls remain available above every page and pane. */
export function CollaborationHeader({
	children,
	roomControlsRef,
	conversationWidth,
	isOverPage = false,
}: CollaborationHeaderProps) {
	const { setIsSearchOpen, searchReturnFocus } = useDashboard();
	return (
		<header
			className={cn(
				"@container/workspace-header h-13 shrink-0",
				conversationWidth !== undefined &&
					"md:absolute md:inset-s-0 md:top-0 md:z-10 md:w-(--conversation-width)",
				isOverPage &&
					"bg-background sticky top-0 z-10 lg:relative lg:bg-transparent",
			)}
			style={
				conversationWidth === undefined
					? undefined
					: ({
							"--conversation-width": `${conversationWidth}px`,
						} as CSSProperties)
			}
		>
			<div className="flex h-full min-w-0 items-center gap-1 px-2 @2xl/workspace-header:gap-2 @2xl/workspace-header:px-7">
				{children}
				<div
					ref={roomControlsRef}
					className="flex min-w-0 flex-1 items-center gap-1 empty:hidden @2xl/workspace-header:gap-2"
				/>
				<Button
					type="button"
					variant="secondary"
					aria-label="Search"
					className="text-muted-foreground ms-auto size-11 shrink-0 gap-2 rounded-full px-0 font-normal @2xl/workspace-header:h-9 @2xl/workspace-header:w-48 @2xl/workspace-header:justify-start @2xl/workspace-header:px-4 @4xl/workspace-header:w-90 pointer-coarse:@2xl/workspace-header:min-h-11"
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
					<Kbd className="ms-auto hidden @4xl/workspace-header:inline-flex">
						{/Mac|iPhone|iPad/.test(navigator.userAgent)
							? "⌘K"
							: "Ctrl K"}
					</Kbd>
				</Button>
			</div>
		</header>
	);
}
