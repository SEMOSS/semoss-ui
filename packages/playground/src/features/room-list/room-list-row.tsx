import { DownloadIcon, MoreVertical, StarIcon, TrashIcon } from "lucide-react";
import { Link } from "react-router";
import { useTranslation } from "@semoss/i18n";
import {
	DropdownMenu,
	DropdownMenuContent,
	DropdownMenuItem,
	DropdownMenuTrigger,
} from "@semoss/ui/dropdown-menu";
import {
	SidebarMenuAction,
	SidebarMenuButton,
	SidebarMenuItem,
} from "@semoss/ui/sidebar";
import { cn } from "@semoss/ui/utils";
import { RoomName } from "@/features/room-name/room-name";
import type { RoomListItem } from "./room-list";

/** Props for {@link RoomListRow}. */
export interface RoomListRowProps {
	room: RoomListItem;
	/** Whether the room is the one open on the page. */
	isActive: boolean;
	/** The room's date line, or null when the theme shows none. */
	date: string | null;
	/** Whether the room is a favorite; the menu offers the opposite. */
	isFavorite: boolean;
	/** Whether to mark a favorite with a star; grouped lists lead each group with favorites. */
	showFavoriteMark: boolean;
	/** Whether the name is being renamed in place. */
	isEditing: boolean;
	/** Whether the room's actions menu is open, from its button or a right click. */
	isMenuOpen: boolean;
	onMenuOpenChange: (isOpen: boolean) => void;
	onStartRename: () => void;
	onCancelRename: () => void;
	onRename: (name: string) => Promise<boolean>;
	onToggleFavorite: () => void;
	onDownload: () => void;
	onDelete: () => void;
}

/**
 * One room in the Chats list: its name (editable in place with a double click or F2), an optional
 * date, and an actions menu that shows on hover, keyboard focus or while open, and always on touch
 * screens. The list owns what the actions do; this row only draws them.
 */
export function RoomListRow({
	room,
	isActive,
	date,
	isFavorite,
	showFavoriteMark,
	isEditing,
	isMenuOpen,
	onMenuOpenChange,
	onStartRename,
	onCancelRename,
	onRename,
	onToggleFavorite,
	onDownload,
	onDelete,
}: RoomListRowProps) {
	const { t } = useTranslation("sidebar");

	// the same name, editable in place, whether or not it is being renamed
	const roomName = (
		<RoomName
			name={room.ROOM_NAME ?? ""}
			placeholder={t("messages.untitled")}
			isRenaming={isEditing}
			onStartRename={onStartRename}
			onRename={onRename}
			onStopRename={onCancelRename}
			className={
				isEditing
					? "h-8 max-w-none flex-1"
					: "min-w-0 flex-1 text-sm leading-tight"
			}
		/>
	);

	return (
		<SidebarMenuItem className="group/room flex">
			{isEditing ? (
				roomName
			) : (
				<>
					<SidebarMenuButton
						isActive={isActive}
						render={
							<Link
								className={cn(
									"h-auto min-h-8 flex-col items-start justify-center py-1",
									date && "gap-1",
								)}
								to={`/room/${room.ROOM_ID}`}
								onContextMenu={(event) => {
									event.preventDefault();
									onMenuOpenChange(true);
								}}
								onKeyDown={(event) => {
									if (event.key !== "F2") return;
									event.preventDefault();
									onStartRename();
								}}
							/>
						}
					>
						<span className="flex w-full min-w-0 items-center gap-1.5">
							{showFavoriteMark ? (
								<StarIcon
									className="text-muted-foreground size-3 shrink-0 fill-current"
									aria-hidden="true"
								/>
							) : null}
							{roomName}
						</span>
						{date && (
							<span className="text-muted-foreground text-xs leading-none">
								{date}
							</span>
						)}
					</SidebarMenuButton>
					<DropdownMenu
						modal={false}
						open={isMenuOpen}
						onOpenChange={onMenuOpenChange}
					>
						<DropdownMenuTrigger
							render={
								<SidebarMenuAction
									showOnHover
									aria-label={t("actions.roomActions")}
									onClick={(e) => e.stopPropagation()}
								/>
							}
						>
							<MoreVertical />
						</DropdownMenuTrigger>
						<DropdownMenuContent
							align="start"
							side="right"
							sideOffset={5}
							className="w-40"
						>
							<DropdownMenuItem
								onClick={(e) => {
									e.stopPropagation();
									onToggleFavorite();
								}}
							>
								<StarIcon
									className={cn(
										"me-2 size-4",
										isFavorite &&
											"fill-warning text-warning",
									)}
								/>
								{isFavorite
									? t("actions.unfavorite")
									: t("actions.favorite")}
							</DropdownMenuItem>
							<DropdownMenuItem
								onClick={(e) => {
									e.stopPropagation();
									onDownload();
								}}
							>
								<DownloadIcon className="me-2 size-4" />
								{t("actions.download")}
							</DropdownMenuItem>
							<DropdownMenuItem
								onClick={(e) => {
									e.stopPropagation();
									onDelete();
								}}
								className="text-destructive focus:text-destructive"
							>
								<TrashIcon className="me-2 size-4" />
								{t("actions.delete")}
							</DropdownMenuItem>
						</DropdownMenuContent>
					</DropdownMenu>
				</>
			)}
		</SidebarMenuItem>
	);
}
