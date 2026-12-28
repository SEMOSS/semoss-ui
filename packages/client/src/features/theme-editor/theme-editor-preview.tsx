import { Maximize2Icon } from "lucide-react";
import { useState } from "react";
import { useTranslation } from "@semoss/i18n";
import type { PlatformThemeApp, PlatformThemeMap } from "@semoss/shared";
import { Button } from "@semoss/ui/button";
import { useTheme } from "@semoss/ui/theme-provider";
import { Tooltip, TooltipContent, TooltipTrigger } from "@semoss/ui/tooltip";
import { ThemeEditorMock } from "./theme-editor-mock";
import { ThemeEditorPreviewControls } from "./theme-editor-preview-controls";
import { ThemeEditorPreviewDialog } from "./theme-editor-preview-dialog";

/** Props for {@link ThemeEditorPreview}. */
export interface ThemeEditorPreviewProps {
	/** The theme's name, for the full-window title. */
	name: string;
	/** The theme to show, unsaved edits included. */
	theme: PlatformThemeMap;
	app: PlatformThemeApp;
	onAppChange: (app: PlatformThemeApp) => void;
}

/**
 * The editor's side preview: a mock of one app with the draft applied to it alone, its app and
 * mode switches, and Expand to fill the window. It starts in the viewer's mode.
 */
export const ThemeEditorPreview = ({
	name,
	theme,
	app,
	onAppChange,
}: ThemeEditorPreviewProps) => {
	const { t } = useTranslation("themeEditor");
	const { resolvedTheme } = useTheme();
	const [mode, setMode] = useState<"light" | "dark">(resolvedTheme);
	const [expanded, setExpanded] = useState(false);

	return (
		<div className="flex flex-col gap-3">
			<ThemeEditorPreviewControls
				app={app}
				mode={mode}
				darkModeEnabled={theme[app].featureFlags.enableDarkMode}
				onAppChange={onAppChange}
				onModeChange={setMode}
			>
				<Tooltip>
					<TooltipTrigger
						render={
							<Button
								type="button"
								variant="ghost"
								size="icon"
								aria-label={t("actions.expand")}
								onClick={() => setExpanded(true)}
							/>
						}
					>
						<Maximize2Icon />
					</TooltipTrigger>
					<TooltipContent>{t("actions.expand")}</TooltipContent>
				</Tooltip>
			</ThemeEditorPreviewControls>
			<ThemeEditorMock
				theme={theme}
				app={app}
				mode={mode}
				className="border-edge rounded-2xl border shadow-xs"
			/>
			<ThemeEditorPreviewDialog
				open={expanded}
				onOpenChange={setExpanded}
				name={name}
				theme={theme}
				app={app}
				mode={mode}
				onAppChange={onAppChange}
				onModeChange={setMode}
			/>
		</div>
	);
};
