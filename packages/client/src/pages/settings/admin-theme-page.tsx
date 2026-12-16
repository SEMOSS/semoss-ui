import { Navigate } from "react-router";
import { ThemeEditor } from "@/features/theme-editor/theme-editor";
import { useSettings } from "@/hooks";

/** The admin's theme settings: the theme editor, for admins in admin mode only. */
export const AdminThemePage = () => {
	const { adminMode } = useSettings();
	if (!adminMode) return <Navigate to="/settings" />;
	return <ThemeEditor />;
};
