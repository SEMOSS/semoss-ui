"use client";

import {
	CircleUserRound,
	LanguagesIcon,
	LogOutIcon,
	MapIcon,
	SettingsIcon,
} from "lucide-react";
import { useNavigate } from "react-router";
import { LANGUAGES, useTranslation } from "@semoss/i18n";
import { useSession } from "@semoss/sdk/react";
import {
	DropdownMenu,
	DropdownMenuCheckboxItem,
	DropdownMenuContent,
	DropdownMenuItem,
	DropdownMenuPortal,
	DropdownMenuSeparator,
	DropdownMenuSub,
	DropdownMenuSubContent,
	DropdownMenuSubTrigger,
	DropdownMenuTrigger,
} from "@semoss/ui/dropdown-menu";
import { SidebarMenuButton, useSidebar } from "@semoss/ui/sidebar";
import { toast } from "@semoss/ui/toast";
import { getErrorMessage } from "@semoss/utility/error";
import { useSettingsDialog } from "@/features/settings/settings-dialog.context";
import { useTour } from "@/hooks";
import { usePlaygroundTheme } from "@/hooks/use-playground-theme";

/** Props for {@link NavUser}. */
export interface NavUserProps {
	/** Reports the account menu opening and closing, so the overlay drawer stays open under it. */
	onOpenChange?: (open: boolean) => void;
}

/**
 * The signed in user's account row at the foot of the drawer: an icon and their name. Clicking it
 * opens the account menu: settings, language, the guided tour, and log out. The tour's last step
 * points here, where it can be replayed.
 */
export const NavUser = ({ onOpenChange }: NavUserProps) => {
	const { t, i18n } = useTranslation(["common", "sidebar"]);
	const { isMobile } = useSidebar();
	const userName = useSession((state) => state.user?.name) ?? "";
	const logout = useSession((state) => state.logout);
	const theme = usePlaygroundTheme();
	const { startTour } = useTour();
	const { openSettings } = useSettingsDialog();

	const navigate = useNavigate();

	const handleLogout = async () => {
		try {
			await logout();
			navigate("/login");
		} catch (e) {
			toast.add({ type: "error", title: getErrorMessage(e) });
		}
	};

	const selectedLanguage = LANGUAGES.find(
		(lang) => lang.code === i18n.language,
	);

	return (
		<DropdownMenu onOpenChange={(open) => onOpenChange?.(open)}>
			<DropdownMenuTrigger
				render={<SidebarMenuButton data-tour="tour-take-tour" />}
			>
				<CircleUserRound aria-hidden="true" />
				<span className="flex-1 truncate text-start">{userName}</span>
			</DropdownMenuTrigger>

			<DropdownMenuContent
				className="w-(--anchor-width) min-w-56 rounded-lg"
				side={isMobile ? "bottom" : "right"}
				align="end"
				sideOffset={4}
			>
				<DropdownMenuItem onClick={() => openSettings()}>
					<SettingsIcon />
					{t("sidebar:userMenu.settings")}
				</DropdownMenuItem>
				<DropdownMenuSub>
					<DropdownMenuSubTrigger>
						<LanguagesIcon />
						{t("sidebar:userMenu.language")}
					</DropdownMenuSubTrigger>
					<DropdownMenuPortal>
						<DropdownMenuSubContent>
							{LANGUAGES.map((lang) => {
								return (
									<DropdownMenuCheckboxItem
										key={lang.code}
										checked={
											selectedLanguage?.code === lang.code
										}
										onCheckedChange={() =>
											i18n.changeLanguage(lang.code)
										}
									>
										{lang.label}
									</DropdownMenuCheckboxItem>
								);
							})}
						</DropdownMenuSubContent>
					</DropdownMenuPortal>
				</DropdownMenuSub>
				{theme.navigation.tour?.show !== false ? (
					<DropdownMenuItem
						onClick={() => {
							navigate("/new");
							startTour();
						}}
					>
						<MapIcon />
						{t("sidebar:takeTour")}
					</DropdownMenuItem>
				) : null}
				<DropdownMenuSeparator />
				<DropdownMenuItem onClick={handleLogout}>
					<LogOutIcon />
					{t("navigation.logOut")}
				</DropdownMenuItem>
			</DropdownMenuContent>
		</DropdownMenu>
	);
};
