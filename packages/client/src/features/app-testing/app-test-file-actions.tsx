import { MenuIcon, PlayIcon } from "lucide-react";
import { useRef } from "react";
import {
	Button,
	DropdownMenu,
	DropdownMenuContent,
	DropdownMenuItem,
	DropdownMenuSeparator,
	DropdownMenuTrigger,
	Tooltip,
	TooltipContent,
	TooltipTrigger,
} from "@semoss/ui/next";

interface AppTestFileActionsProps {
	/** Test name included in the icon buttons' accessible names. */
	name: string;
	isBusy: boolean;
	isLoading: boolean;
	onRun: () => void;
	/** Opens a file dialog and remembers the menu trigger for focus return. */
	onOpen: (
		mode: "view" | "edit" | "delete",
		trigger: HTMLButtonElement | null,
	) => void;
	onHistory: (trigger: HTMLButtonElement | null) => void;
}

/** Keep the run action visible and group secondary actions with predictable dialog focus. */
export const AppTestFileActions = ({
	name,
	isBusy,
	isLoading,
	onRun,
	onOpen,
	onHistory,
}: AppTestFileActionsProps) => {
	const menuTrigger = useRef<HTMLButtonElement | null>(null);
	const isOpeningDialog = useRef(false);
	const handleOpen = (mode: "view" | "edit" | "delete"): void => {
		isOpeningDialog.current = true;
		onOpen(mode, menuTrigger.current);
	};
	return (
		<div className="flex items-center gap-1">
			<Tooltip>
				<TooltipTrigger asChild>
					<Button
						type="button"
						size="icon-sm"
						variant="ghost"
						disabled={isBusy || isLoading}
						aria-label={`Run test ${name}`}
						onClick={onRun}
					>
						<PlayIcon aria-hidden="true" className="size-4" />
					</Button>
				</TooltipTrigger>
				<TooltipContent>Run test</TooltipContent>
			</Tooltip>
			<DropdownMenu
				onOpenChange={(isOpen) => {
					if (isOpen) isOpeningDialog.current = false;
				}}
			>
				<DropdownMenuTrigger asChild>
					<Button
						ref={menuTrigger}
						type="button"
						size="icon-sm"
						variant="ghost"
						aria-label={`Actions for ${name}`}
						title="Test actions"
					>
						<MenuIcon aria-hidden="true" className="size-4" />
					</Button>
				</DropdownMenuTrigger>
				<DropdownMenuContent
					align="end"
					onCloseAutoFocus={(event) => {
						// The dialog owns focus when selecting an action; Escape returns to this menu normally.
						if (isOpeningDialog.current) event.preventDefault();
					}}
				>
					<DropdownMenuItem onSelect={() => handleOpen("view")}>
						View
					</DropdownMenuItem>
					<DropdownMenuItem
						disabled={isBusy || isLoading}
						onSelect={() => handleOpen("edit")}
					>
						Edit
					</DropdownMenuItem>
					<DropdownMenuItem
						onSelect={() => {
							isOpeningDialog.current = true;
							onHistory(menuTrigger.current);
						}}
					>
						History
					</DropdownMenuItem>
					<DropdownMenuSeparator />
					<DropdownMenuItem
						variant="destructive"
						disabled={isBusy || isLoading}
						onSelect={() => handleOpen("delete")}
					>
						Delete
					</DropdownMenuItem>
				</DropdownMenuContent>
			</DropdownMenu>
		</div>
	);
};
