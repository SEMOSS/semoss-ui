import { LogOut, Settings } from "lucide-react";
import { useRef, useState } from "react";
import { Link, useNavigate } from "react-router";
import { useSession } from "@semoss/sdk/react";
import {
	DropdownMenu,
	DropdownMenuContent,
	DropdownMenuGroup,
	DropdownMenuItem,
	DropdownMenuLabel,
	DropdownMenuSeparator,
	DropdownMenuTrigger,
} from "@semoss/ui/dropdown-menu";
import { SidebarMenuButton } from "@semoss/ui/sidebar";
import { Spinner } from "@semoss/ui/spinner";
import { Tooltip, TooltipContent, TooltipTrigger } from "@semoss/ui/tooltip";
import { P, Small } from "@semoss/ui/typography";
import { useCollaborationSession } from "../state/collaboration-session.context";
import { PersonAvatar } from "./person-avatar";

interface CollaborationProfileMenuProps {
	/** Compact navigation shows only the avatar icon. */
	isCollapsed?: boolean;
	/** Closes mobile navigation after choosing a destination. */
	onNavigate?: () => void;
	/** Tells the drawer the menu is open, so it stays open while the pointer is over the menu. */
	onOpenChange?: (isOpen: boolean) => void;
}

/** The account row, with the person's full name; its actions use the current session and leave failed logout attempts retryable. */
export function CollaborationProfileMenu({
	isCollapsed = false,
	onNavigate,
	onOpenChange,
}: CollaborationProfileMenuProps) {
	const { state } = useCollaborationSession();
	const logout = useSession((state) => state.logout);
	const navigate = useNavigate();
	const [isOpen, setIsLocalOpen] = useState(false);
	function setIsOpen(open: boolean): void {
		setIsLocalOpen(open);
		onOpenChange?.(open);
	}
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
			<Tooltip>
				<TooltipTrigger
					render={
						<DropdownMenuTrigger
							render={
								<SidebarMenuButton
									type="button"
									size="lg"
									className="h-10"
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
											{name}
										</span>
									)}
								</SidebarMenuButton>
							}
						/>
					}
				/>
				{isCollapsed && (
					<TooltipContent side="right">Account</TooltipContent>
				)}
			</Tooltip>
			<DropdownMenuContent
				align="start"
				side="top"
				className="w-64 motion-reduce:animate-none"
			>
				<DropdownMenuGroup>
					<DropdownMenuLabel className="space-y-1 px-2 py-2">
						<P className="text-sm font-medium break-words">
							{name}
						</P>
						{email && (
							<Small className="text-muted-foreground block text-xs font-normal break-words">
								{email}
							</Small>
						)}
					</DropdownMenuLabel>
				</DropdownMenuGroup>
				<DropdownMenuSeparator />
				<DropdownMenuItem
					disabled={isLoggingOut}
					className="pointer-coarse:min-h-11"
					render={
						<Link
							to="/settings"
							onClick={(event) => {
								if (isLogoutPending.current) {
									event.preventDefault();
									return;
								}
								onNavigate?.();
							}}
						/>
					}
				>
					<Settings aria-hidden="true" />
					Settings
				</DropdownMenuItem>
				<DropdownMenuItem
					disabled={isLoggingOut}
					className="pointer-coarse:min-h-11"
					// stays open while logging out, so a refusal shows its alert in the menu
					closeOnClick={false}
					onClick={() => void handleLogout()}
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
