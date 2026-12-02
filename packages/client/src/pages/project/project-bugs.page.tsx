import { Navigate } from "react-router";
import { ResourceBugsView } from "@/features/resource-bugs/resource-bugs-view";
import { useProject } from "@/hooks/use-project";

/** Opens project bugs for a catalog owner and guards direct links. */
export function ProjectBugsPage() {
	const { project, permission } = useProject();
	if (permission !== "OWNER") return <Navigate to=".." replace />;
	return (
		<ResourceBugsView
			key={project.project_id}
			scope="PROJECT"
			resourceId={project.project_id}
		/>
	);
}
