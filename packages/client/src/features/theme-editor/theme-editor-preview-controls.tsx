import {
	MessagesSquareIcon,
	MonitorIcon,
	MoonIcon,
	SunIcon,
	UsersIcon,
} from "lucide-react";
import type { ReactNode } from "react";
import { useTranslation } from "@semoss/i18n";
import type { PlatformThemeApp } from "@semoss/shared";
import { ToggleGroup, ToggleGroupItem } from "@semoss/ui/toggle-group";
import { Tooltip, TooltipContent, TooltipTrigger } from "@semoss/ui/tooltip";
import { THEME_EDITOR_APPS } from "./theme-editor-model";

const APP_ICONS: Record<PlatformThemeApp, ReactNode> = {
	client: <MonitorIcon />,
	playground: <MessagesSquareIcon />,
	collaboration: <UsersIcon />,
};

const MODE_ICONS: Record<"light" | "dark", ReactNode> = {
	light: <SunIcon />,
	dark: <MoonIcon />,
};

/** Props for {@link ThemeEditorPreviewControls}. */
export interface ThemeEditorPreviewControlsProps {
	app: PlatformThemeApp;
	mode: "light" | "dark";
	/** Whether the shown app lets users pick dark mode; off disables the mode switch. */
	darkModeEnabled: boolean;
	onAppChange: (app: PlatformThemeApp) => void;
	onModeChange: (mode: "light" | "dark") => void;
	/** Actions after the switches, such as Expand. */
	children?: ReactNode;
}

/**
 * The preview's switches, as icons with tooltips: which app to show and in which mode. The mode is the
 * preview's own; the page's mode and the saved preference are left alone.
 */
export const ThemeEditorPreviewControls = ({
	app,
	mode,
	darkModeEnabled,
	onAppChange,
	onModeChange,
	children,
}: ThemeEditorPreviewControlsProps) => {
	const { t } = useTranslation("themeEditor");
	return (
		<div className="flex items-center gap-2">
			<ToggleGroup
				variant="outline"
				spacing={0}
				value={[app]}
				aria-label={t("preview.app")}
				onValueChange={(value) => {
					// a pressed segment cannot be unpressed; the group never goes empty
					const next = THEME_EDITOR_APPS.find(
						(item) => item === value[0],
					);
					if (next) onAppChange(next);
				}}
			>
				{THEME_EDITOR_APPS.map((item) => (
					<Tooltip key={item}>
						<TooltipTrigger
							render={
								<ToggleGroupItem
									value={item}
									aria-label={t(`apps.${item}`)}
								/>
							}
						>
							{APP_ICONS[item]}
						</TooltipTrigger>
						<TooltipContent>{t(`apps.${item}`)}</TooltipContent>
					</Tooltip>
				))}
			</ToggleGroup>
			<ToggleGroup
				variant="outline"
				spacing={0}
				value={[darkModeEnabled ? mode : "light"]}
				disabled={!darkModeEnabled}
				aria-label={t("mode.label")}
				onValueChange={(value) => {
					const next = value[0];
					if (next === "light" || next === "dark") onModeChange(next);
				}}
			>
				{(["light", "dark"] as const).map((item) => (
					<Tooltip key={item}>
						<TooltipTrigger
							render={
								<ToggleGroupItem
									value={item}
									aria-label={t(`mode.${item}`)}
								/>
							}
						>
							{MODE_ICONS[item]}
						</TooltipTrigger>
						<TooltipContent>{t(`mode.${item}`)}</TooltipContent>
					</Tooltip>
				))}
			</ToggleGroup>
			<div className="ms-auto flex items-center gap-1">{children}</div>
		</div>
	);
};
