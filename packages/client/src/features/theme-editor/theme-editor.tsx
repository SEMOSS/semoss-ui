import { Navigate } from "react-router";
import { Spinner } from "@semoss/ui/spinner";
import { ThemeEditorBreadcrumb } from "./theme-editor-breadcrumb";
import { ThemeEditorForm } from "./theme-editor-form";
import { ThemeEditorGallery } from "./theme-editor-gallery";
import { THEME_EDITOR_BUILT_IN, useThemeEditor } from "./use-theme-editor";

/**
 * The admin theme editor: the gallery of every theme, or, given a theme's id, the editor for it on
 * its own page, where the defaults can be read but not changed. Each app's section is edited in its
 * own tab and previewed on mocks only, so the live theme and this page never change until a theme
 * is saved or activated.
 */
export const ThemeEditor = ({
	themeId,
}: {
	/** The theme to edit; omitted, the gallery shows. */
	themeId?: string;
}) => {
	const editor = useThemeEditor(themeId);
	// a theme's page draws its own breadcrumb, which is the way back to the gallery
	const breadcrumb = themeId ? (
		<ThemeEditorBreadcrumb name={editor.opened?.name ?? ""} />
	) : null;

	if (editor.status === "LOADING") {
		return (
			<>
				{breadcrumb}
				<div className="flex items-center justify-center py-8">
					<Spinner />
				</div>
			</>
		);
	}

	if (editor.opened) {
		return (
			<>
				{breadcrumb}
				<ThemeEditorForm
					key={editor.opened.id}
					editor={editor}
					theme={editor.opened}
					readOnly={editor.opened.id === THEME_EDITOR_BUILT_IN}
				/>
			</>
		);
	}

	// a theme that was deleted, or never existed, leaves its page for the gallery
	if (themeId) return <Navigate to="/settings/admin-theme" replace />;

	return <ThemeEditorGallery editor={editor} />;
};
