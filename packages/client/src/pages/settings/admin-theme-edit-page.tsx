import { Navigate, useParams } from "react-router";
import { ThemeEditor } from "@/features/theme-editor/theme-editor";
import { useSettings } from "@/hooks";

/** One admin theme open in the editor, at its own address so a link or Back returns to it. */
export const AdminThemeEditPage = () => {
	const { adminMode } = useSettings();
	const { id } = useParams();
	if (!adminMode) return <Navigate to="/settings" />;
	return <ThemeEditor themeId={id} />;
};
