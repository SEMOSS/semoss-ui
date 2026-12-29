import { useTranslation } from "@semoss/i18n";
import type { PlatformThemeApp, PlatformThemeMap } from "@semoss/shared";
import { Dialog, DialogContent, DialogTitle } from "@semoss/ui/dialog";
import { ThemeEditorMock } from "./theme-editor-mock";
import { ThemeEditorPreviewControls } from "./theme-editor-preview-controls";

/** Props for {@link ThemeEditorPreviewDialog}. */
export interface ThemeEditorPreviewDialogProps {
	open: boolean;
	onOpenChange: (open: boolean) => void;
	/** The theme's name, as the dialog's title. */
	name: string;
	theme: PlatformThemeMap;
	app: PlatformThemeApp;
	mode: "light" | "dark";
	onAppChange: (app: PlatformThemeApp) => void;
	onModeChange: (mode: "light" | "dark") => void;
}

/** The preview filling the window, with the same switches; Escape or Close returns. */
export const ThemeEditorPreviewDialog = ({
	open,
	onOpenChange,
	name,
	theme,
	app,
	mode,
	onAppChange,
	onModeChange,
}: ThemeEditorPreviewDialogProps) => {
	const { t } = useTranslation("themeEditor");
	return (
		<Dialog open={open} onOpenChange={onOpenChange}>
			<DialogContent
				closeLabel={t("actions.close")}
				className="flex h-dvh max-h-dvh w-dvw max-w-dvw flex-col overflow-hidden rounded-none border-0 p-3 sm:w-dvw sm:max-w-dvw"
			>
				<div className="flex items-center gap-3 pe-10">
					<DialogTitle className="truncate">{name}</DialogTitle>
					<div className="flex-1">
						<ThemeEditorPreviewControls
							app={app}
							mode={mode}
							darkModeEnabled={
								theme[app].featureFlags.enableDarkMode
							}
							onAppChange={onAppChange}
							onModeChange={onModeChange}
						/>
					</div>
				</div>
				<ThemeEditorMock
					theme={theme}
					app={app}
					mode={mode}
					className="aspect-auto min-h-0 flex-1"
				/>
			</DialogContent>
		</Dialog>
	);
};
