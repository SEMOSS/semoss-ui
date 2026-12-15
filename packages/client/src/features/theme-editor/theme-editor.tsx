import { useEffect } from "react";
import { useTranslation } from "@semoss/i18n";
import {
	DEFAULT_PLATFORM_THEME,
	usePlatformThemePreview,
} from "@semoss/shared";
import {
	Empty,
	EmptyDescription,
	EmptyHeader,
	EmptyTitle,
} from "@semoss/ui/empty";
import { Spinner } from "@semoss/ui/spinner";
import { ThemeEditorForm } from "./theme-editor-form";
import { ThemeEditorToolbar } from "./theme-editor-toolbar";
import { THEME_EDITOR_NONE, useThemeEditor } from "./use-theme-editor";

/**
 * The admin theme editor: pick, create, delete and activate themes, and edit each app's isolated
 * section (client, playground, collaboration). It opens on the active theme, else on No Theme,
 * where every app shows its defaults; activating No Theme turns the active theme off. The page
 * previews the selection's client section, unsaved edits included; Save persists it.
 */
export const ThemeEditor = () => {
	const { t } = useTranslation("themeEditor");
	const editor = useThemeEditor();
	const isNone = editor.selectedId === THEME_EDITOR_NONE;

	// No Theme previews the defaults; the preview ends with the editor. Wait for the list to
	// load: `selectedId` starts at No Theme, so without this the defaults flash over the active
	// theme until the read finishes and the form takes over.
	const isLoaded = editor.status === "READY";
	const preview = usePlatformThemePreview<"client">();
	useEffect(() => {
		if (isLoaded && isNone) preview(DEFAULT_PLATFORM_THEME.client);
	}, [isLoaded, isNone, preview]);
	useEffect(() => () => preview(null), [preview]);

	if (editor.status === "LOADING") {
		return (
			<div className="flex items-center justify-center py-8">
				<Spinner />
			</div>
		);
	}

	if (!isNone) {
		return <ThemeEditorForm key={editor.selectedId} editor={editor} />;
	}

	return (
		<div className="flex w-full flex-1 flex-col gap-4">
			<ThemeEditorToolbar
				editor={editor}
				isDirty={false}
				isSaving={false}
			/>
			<Empty>
				<EmptyHeader>
					<EmptyTitle>{t("none.title")}</EmptyTitle>
					<EmptyDescription>{t("none.description")}</EmptyDescription>
				</EmptyHeader>
			</Empty>
		</div>
	);
};
