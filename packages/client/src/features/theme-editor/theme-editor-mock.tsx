import type { PlatformThemeApp, PlatformThemeMap } from "@semoss/shared";
import twilight from "@semoss/shared/assets/img/backdrops/twilight.svg";
import twilightDark from "@semoss/shared/assets/img/backdrops/twilight-dark.svg";
import { cn } from "@semoss/ui/utils";
import { ThemeEditorMockClient } from "./theme-editor-mock-client";
import { ThemeEditorMockCollaboration } from "./theme-editor-mock-collaboration";
import { ThemeEditorMockFrame } from "./theme-editor-mock-frame";
import { ThemeEditorMockPlayground } from "./theme-editor-mock-playground";
import { buildThemeEditorPreviewVars } from "./theme-editor-model";

/** Props for {@link ThemeEditorMock}. */
export interface ThemeEditorMockProps {
	theme: PlatformThemeMap;
	app: PlatformThemeApp;
	/** The mode to show; light when the app's section turns dark mode off. */
	mode: "light" | "dark";
	className?: string;
}

/**
 * One app of a theme as a scaled, isolated picture. The section's tokens and background are set
 * on the mock's own root, so the page, its `<head>`, its saved mode and the live theme stay as they
 * are; a section with no background shows the apps' shared Twilight scene. With the page dark and
 * the mock light, Tailwind `dark:` variants still match from `<html>`; token-driven styles are
 * exact. Tiles, the side preview and the full-window view all use it.
 */
export const ThemeEditorMock = ({
	theme,
	app,
	mode,
	className,
}: ThemeEditorMockProps) => {
	const section = theme[app];
	const shown = section.featureFlags.enableDarkMode ? mode : "light";
	const background = section.background.image
		? section.background
		: { image: twilight, imageDark: twilightDark };
	return (
		<ThemeEditorMockFrame className={className}>
			<div
				data-slot="theme-editor-mock"
				className={cn(
					"bg-background text-foreground size-full",
					shown === "dark" && "dark",
				)}
				// admin-configured theme data (the draft's tokens and images), as in the renderer carve-out
				style={{
					...buildThemeEditorPreviewVars(
						{ tokens: section.tokens, background },
						shown,
					),
					colorScheme: shown,
				}}
			>
				{app === "client" ? (
					<ThemeEditorMockClient
						section={theme.client}
						mode={shown}
					/>
				) : app === "playground" ? (
					<ThemeEditorMockPlayground
						section={theme.playground}
						mode={shown}
					/>
				) : (
					<ThemeEditorMockCollaboration
						section={theme.collaboration}
						mode={shown}
					/>
				)}
			</div>
		</ThemeEditorMockFrame>
	);
};
