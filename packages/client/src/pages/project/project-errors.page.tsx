import { Navigate } from "react-router";
import { ProjectErrorsDashboard } from "@/features/project-errors/project-errors-dashboard";
import { useProject } from "@/hooks/use-project";

/** Displays the app error dashboard on the app's editor and owner Errors tab. */
export function ProjectErrorsPage() {
	const { project, permission } = useProject();
	if (permission !== "OWNER" && permission !== "EDIT")
		return <Navigate to=".." replace />;
	return (
		<ProjectErrorsDashboard
			key={project.project_id}
			project={project.project_id}
		/>
	);
}
