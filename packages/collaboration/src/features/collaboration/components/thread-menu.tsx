import { Ellipsis } from "lucide-react";
import { type ReactElement, type ReactNode, useRef, useState } from "react";
import { Button } from "@semoss/ui/button";
import {
	ContextMenu,
	ContextMenuContent,
	ContextMenuTrigger,
} from "@semoss/ui/context-menu";
import { Popover, PopoverContent, PopoverTrigger } from "@semoss/ui/popover";
import type { Thread, WorkItem } from "../state/collaboration.types";
import { threadFocusTarget } from "./thread-menu.utils";
import { ThreadMenuItems } from "./thread-menu-items";
import {
	type ThreadMenuAction,
	useThreadMenuActions,
} from "./use-thread-menu-actions";

/** Row-level context actions with an equivalent visible keyboard/touch entry point. */
export function ThreadMenu({
	thread,
	item,
	children,
	onNavigate,
	triggerId,
	sourceMessageId,
	isSourceIncluded,
	additionalActions = [],
}: {
	thread: Thread;
	item?: WorkItem;
	/** Render the row and place its overflow button beside the existing controls. */
	children?: (menu: ReactNode) => ReactElement;
	onNavigate?: () => void;
	/** Optional stable target for focus return from the Work dock. */
	triggerId?: string;
	/** Email-card actions target that message, never another source. */
	sourceMessageId?: string;
	isSourceIncluded?: boolean;
	/** Surface-specific context actions share the existing overflow and context menu. */
	additionalActions?: ThreadMenuAction[];
}) {
	const triggerRef = useRef<HTMLButtonElement>(null);
	const movesFocus = useRef(false);
	const [isDropdownOpen, setIsDropdownOpen] = useState(false);
	const baseGroups = useThreadMenuActions({
		thread,
		item,
		triggerRef,
		onNavigate,
		sourceMessageId,
		isSourceIncluded,
	});
	const groups = additionalActions.length
		? [{ id: "context", actions: additionalActions }, ...baseGroups]
		: baseGroups;
	const handleSelect = (action: ThreadMenuAction) => {
		movesFocus.current = Boolean(action.movesFocus);
		setIsDropdownOpen(false);
		action.onSelect();
	};
	// an action that moves focus on its own keeps it
	const handleFinalFocus = () =>
		movesFocus.current ? false : threadFocusTarget(triggerRef.current);
	const menu = (
		<Popover
			open={isDropdownOpen}
			onOpenChange={(open) => {
				if (open) movesFocus.current = false;
				setIsDropdownOpen(open);
			}}
		>
			<PopoverTrigger
				render={
					<Button
						ref={triggerRef}
						id={triggerId}
						type="button"
						variant="ghost"
						size="icon-sm"
						className="shrink-0 pointer-coarse:size-11"
						aria-label={`${sourceMessageId ? "Email" : "Thread"} actions for ${thread.subject}`}
					>
						<Ellipsis aria-hidden="true" />
					</Button>
				}
			/>
			<PopoverContent
				align="end"
				className="max-h-[min(24rem,var(--available-height))] w-64 max-w-[calc(100vw-1rem)] overflow-y-auto p-2"
				aria-label={`${sourceMessageId ? "Email" : "Thread"} actions for ${thread.subject}`}
				finalFocus={handleFinalFocus}
			>
				<ThreadMenuItems
					groups={groups}
					presentation="popover"
					onSelect={handleSelect}
				/>
			</PopoverContent>
		</Popover>
	);

	return (
		<ContextMenu
			onOpenChange={(open) => {
				if (open) {
					movesFocus.current = false;
					setIsDropdownOpen(false);
				}
			}}
		>
			{/* the popover opens from its button, right-click, or the keyboard menu key; never on hover */}
			<ContextMenuTrigger
				render={children ? children(menu) : <div>{menu}</div>}
				onKeyDown={(event) => {
					if (
						event.key === "ContextMenu" ||
						(event.shiftKey && event.key === "F10")
					) {
						event.preventDefault();
						movesFocus.current = false;
						setIsDropdownOpen(true);
					}
				}}
			/>
			<ContextMenuContent finalFocus={handleFinalFocus}>
				<ThreadMenuItems
					groups={groups}
					presentation="context"
					onSelect={handleSelect}
				/>
			</ContextMenuContent>
		</ContextMenu>
	);
}
