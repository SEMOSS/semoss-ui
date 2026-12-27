import { ChevronDown } from "lucide-react";
import { Button } from "@semoss/ui/button";
import {
	DropdownMenu,
	DropdownMenuContent,
	DropdownMenuGroup,
	DropdownMenuItem,
	DropdownMenuLabel,
	DropdownMenuSeparator,
	DropdownMenuTrigger,
} from "@semoss/ui/dropdown-menu";
import type { Room } from "../state/collaboration.types";

interface RoomSelectorProps {
	rooms: Room[];
	onRoomSelect: (roomId: string) => void;
	label?: string;
}

function formatActivityTime(timestamp: string): string {
	if (!timestamp) return "";
	const date = new Date(timestamp);
	const now = new Date();
	const diff = now.getTime() - date.getTime();
	const minutes = Math.floor(diff / 60000);
	const hours = Math.floor(diff / 3600000);
	const days = Math.floor(diff / 86400000);

	if (minutes < 1) return "Just now";
	if (minutes < 60) return `${minutes}m ago`;
	if (hours < 24) return `${hours}h ago`;
	if (days < 7) return `${days}d ago`;
	return date.toLocaleDateString();
}

export function RoomSelector({
	rooms,
	onRoomSelect,
	label = "Switch to chat",
}: RoomSelectorProps) {
	if (!rooms || rooms.length === 0) return null;

	return (
		<div className="mb-6">
			<DropdownMenu>
				<DropdownMenuTrigger
					render={
						<Button type="button" variant="outline" size="sm">
							{label}
							{rooms.length > 0 && (
								<span className="bg-primary text-primary-foreground ml-2 inline-flex items-center justify-center rounded-full px-2 py-0.5 text-xs font-semibold">
									{rooms.length}
								</span>
							)}
							<ChevronDown
								aria-hidden="true"
								className="ml-2 h-4 w-4"
							/>
						</Button>
					}
				/>
				<DropdownMenuContent align="start" className="w-56">
					<DropdownMenuGroup>
						<DropdownMenuLabel>
							{rooms.length} chat{rooms.length !== 1 ? "s" : ""}
						</DropdownMenuLabel>
						<DropdownMenuSeparator />
						{rooms.map((room, idx) => (
							<DropdownMenuItem
								key={room.id}
								onClick={() => onRoomSelect(room.id)}
								className="flex items-center justify-between gap-2 py-2"
							>
								<div className="flex min-w-0 items-center gap-2">
									{idx === 0 && (
										<span className="bg-success inline-block h-2 w-2 shrink-0 rounded-full" />
									)}
									<span className="truncate text-sm font-medium">
										{room.title ||
											`Chat ${rooms.length - idx}`}
									</span>
								</div>
								<span className="text-muted-foreground shrink-0 text-xs">
									{formatActivityTime(room.lastActivity)}
								</span>
							</DropdownMenuItem>
						))}
					</DropdownMenuGroup>
				</DropdownMenuContent>
			</DropdownMenu>
		</div>
	);
}
