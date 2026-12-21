import { LogOut } from "lucide-react";
import { useRef, useState } from "react";
import { useNavigate } from "react-router";
import { useSession } from "@semoss/sdk/react";
import {
	Button,
	cn,
	DropdownMenu,
	DropdownMenuContent,
	DropdownMenuItem,
	DropdownMenuLabel,
	DropdownMenuSeparator,
	DropdownMenuTrigger,
	P,
	Small,
	Spinner,
	Tooltip,
	TooltipContent,
	TooltipTrigger,
} from "@semoss/ui/next";
import { givenFirst } from "@/lib/person-name";
import { useCollaborationSession } from "../state/collaboration-session.context";
import { PersonAvatar } from "./person-avatar";

interface CollaborationProfileMenuProps {
	/** Compact navigation shows only the avatar icon. */
	isCollapsed?: boolean;
}

/** Account actions use the current session and leave failed logout attempts retryable. */
export function CollaborationProfileMenu({
	isCollapsed = false,
}: CollaborationProfileMenuProps) {
	const { state } = useCollaborationSession();
	const logout = useSession((state) => state.logout);
	const navigate = useNavigate();
	const [isOpen, setIsOpen] = useState(false);
	const [isLoggingOut, setIsLoggingOut] = useState(false);
	const [error, setError] = useState("");
	const isLogoutPending = useRef(false);
	const name =
		state.liveProfile?.name?.trim() || state.profile.name.trim() || "You";
	const email = state.liveProfile?.email || state.profile.email;

	/** End the SDK session before replacing the current location. */
	async function handleLogout(): Promise<void> {
		if (isLogoutPending.current) return;
		isLogoutPending.current = true;
		setIsLoggingOut(true);
		setError("");
		try {
			// throws when refused; the login page then reads the signed out session
			await logout();
			await navigate("/login", { replace: true });
		} catch {
			setError("Could not log out. Please try again.");
			setIsOpen(true);
		} finally {
			isLogoutPending.current = false;
			setIsLoggingOut(false);
		}
	}

	return (
		<DropdownMenu open={isOpen} onOpenChange={setIsOpen}>
			<Tooltip disableHoverableContent={false}>
				<TooltipTrigger asChild>
					<DropdownMenuTrigger asChild>
						<Button
							type="button"
							variant="ghost"
							size={isCollapsed ? "icon" : "sm"}
							className={cn(
								"min-h-9 w-full justify-start gap-2 rounded-lg px-2 text-xs font-normal pointer-coarse:min-h-11",
								isCollapsed &&
									"size-11 justify-center rounded-full px-0",
							)}
							aria-label={`Account menu for ${name}`}
						>
							<PersonAvatar
								name={name}
								email={email}
								className="size-7 shrink-0"
								tone="bg-primary/10 text-primary"
							/>
							{!isCollapsed && (
								<span className="text-foreground min-w-0 truncate">
									{givenFirst(name)}
								</span>
							)}
						</Button>
					</DropdownMenuTrigger>
				</TooltipTrigger>
				{isCollapsed && (
					<TooltipContent side="right">Account</TooltipContent>
				)}
			</Tooltip>
			<DropdownMenuContent
				align="start"
				side="top"
				className="w-64 motion-reduce:animate-none"
			>
				<DropdownMenuLabel className="space-y-1 px-2 py-2">
					<P className="text-sm font-medium break-words">{name}</P>
					{email && (
						<Small className="text-muted-foreground block text-xs font-normal break-words">
							{email}
						</Small>
					)}
				</DropdownMenuLabel>
				<DropdownMenuSeparator />
				<DropdownMenuItem
					disabled={isLoggingOut}
					className="pointer-coarse:min-h-11"
					onSelect={(event) => {
						event.preventDefault();
						void handleLogout();
					}}
				>
					{isLoggingOut ? (
						<Spinner aria-hidden="true" />
					) : (
						<LogOut aria-hidden="true" />
					)}
					{isLoggingOut ? "Logging out…" : "Log out"}
				</DropdownMenuItem>
				{error && (
					<P
						role="alert"
						className="text-destructive px-2 py-2 text-sm"
					>
						{error}
					</P>
				)}
			</DropdownMenuContent>
		</DropdownMenu>
	);
}
