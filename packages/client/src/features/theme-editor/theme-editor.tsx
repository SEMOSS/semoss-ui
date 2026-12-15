import { Navigate } from "react-router";
import { Spinner } from "@semoss/ui/spinner";
import { ThemeEditorForm } from "./theme-editor-form";
import { ThemeEditorGallery } from "./theme-editor-gallery";
import { useThemeEditor } from "./use-theme-editor";

/**
 * The admin theme editor: the gallery of every theme, or, given a theme's id, the editor for it on
 * its own page. Each app's section is edited in its own tab and previewed on mocks only, so the
 * live theme and this page never change until a theme is saved or activated.
 */
export const ThemeEditor = ({
	themeId,
}: {
	/** The theme to edit; omitted, the gallery shows. */
	themeId?: string;
}) => {
	const editor = useThemeEditor(themeId);

	if (editor.status === "LOADING") {
		return (
			<div className="flex items-center justify-center py-8">
				<Spinner />
			</div>
		);
	}

	if (editor.opened) {
		return (
			<ThemeEditorForm
				key={editor.opened.id}
				editor={editor}
				theme={editor.opened}
			/>
		);
	}

	// a theme that was deleted, or never existed, leaves its page for the gallery
	if (themeId) return <Navigate to="/settings/admin-theme" replace />;

	return <ThemeEditorGallery editor={editor} />;
};
