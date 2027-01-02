import { Navigate } from "react-router";
import { InsightProvider } from "@semoss/sdk/react";
import { ProjectNavbar, ProjectShareButton } from "@/components/project";
import {
	AGENT_WORKBENCH_COMPONENTS,
	AgentWorkbench,
} from "@/components/workbench";
import { WorkbenchProvider } from "@/contexts";
import { EditExternalAgent } from "@/features/external-agent/edit-external-agent";
import { usePage, useProject } from "@/hooks";

/**
 * Editable surface for a WORKSPACE project. Owns the insight (bound to the
 * project so pixels run in its context) and the workbench store, then renders
 * the workbench. An external agent has only its connection to edit.
 */
export const EditAgentPage = () => {
	const { project, permission, catalog } = useProject();

	usePage({
		showNavbarLogo: false,
	});

	if (permission === "DISCOVERABLE") {
		return (
			<Navigate to={`${catalog.path}/${project.project_id}`} replace />
		);
	}

	if (project.external_agent) {
		return (
			<>
				<ProjectNavbar actions={<ProjectShareButton />} />
				<EditExternalAgent
					workspaceId={project.project_id}
					name={project.project_display_name || project.project_name}
					isOwner={permission === "OWNER"}
				/>
			</>
		);
	}

	return (
		<InsightProvider options={{ app: project.project_id }}>
			<WorkbenchProvider components={AGENT_WORKBENCH_COMPONENTS}>
				<ProjectNavbar actions={<ProjectShareButton />} />
				<AgentWorkbench />
			</WorkbenchProvider>
		</InsightProvider>
	);
};
