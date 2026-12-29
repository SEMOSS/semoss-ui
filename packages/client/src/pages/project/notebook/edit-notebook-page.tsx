import { ChevronRightIcon, EyeIcon } from "lucide-react";
import { Link, Navigate } from "react-router";
import { InsightProvider } from "@semoss/sdk/react";
import {
	Breadcrumb,
	BreadcrumbItem,
	BreadcrumbLink,
	BreadcrumbList,
	BreadcrumbPage,
	BreadcrumbSeparator,
} from "@semoss/ui/breadcrumb";
import { Button } from "@semoss/ui/button";
import { Tooltip, TooltipContent, TooltipTrigger } from "@semoss/ui/tooltip";
import { ProjectShareButton } from "@/components/project";
import { NavbarHeader, NavbarLeft, NavbarRight } from "@/components/shared";
import {
	NOTEBOOK_WORKBENCH_COMPONENTS,
	NotebookWorkbench,
} from "@/components/workbench";
import { WorkbenchProvider } from "@/contexts";
import { usePage, useProject } from "@/hooks";

/**
 * Editable surface for a NOTEBOOK project. Owns the insight (bound to the
 * project so pixels run in its context) and the workbench store, then renders
 * the notebook workbench.
 */
export const EditNotebookPage = () => {
	const { project, permission, catalog } = useProject();

	usePage({
		showNavbarLogo: false,
	});

	if (permission === "DISCOVERABLE") {
		return (
			<Navigate to={`${catalog.path}/${project.project_id}`} replace />
		);
	}

	return (
		<InsightProvider options={{ app: project.project_id }}>
			<WorkbenchProvider components={NOTEBOOK_WORKBENCH_COMPONENTS}>
				<NavbarLeft>
					<NavbarHeader logo={null} />
					<Breadcrumb>
						<BreadcrumbList>
							<BreadcrumbItem>
								<BreadcrumbLink
									render={<Link to={catalog.path} />}
								>
									{catalog.name} Catalog
								</BreadcrumbLink>
							</BreadcrumbItem>
							<BreadcrumbSeparator>
								<ChevronRightIcon />
							</BreadcrumbSeparator>
							<BreadcrumbItem>
								<BreadcrumbPage
									title={
										project.project_display_name ||
										project.project_name
									}
								>
									{project.project_display_name ||
										project.project_name}
								</BreadcrumbPage>
							</BreadcrumbItem>
						</BreadcrumbList>
					</Breadcrumb>
				</NavbarLeft>
				<NavbarRight>
					<ProjectShareButton />
					<Tooltip>
						<TooltipTrigger
							render={
								<Button
									aria-label={"View"}
									variant="ghost"
									size="icon"
									data-testid="editNotebookPage-view-btn"
									render={<Link to="../view" />}
									nativeButton={false}
								/>
							}
						>
							<EyeIcon className="size-4" />
						</TooltipTrigger>
						<TooltipContent>View</TooltipContent>
					</Tooltip>
				</NavbarRight>
				<NotebookWorkbench />
			</WorkbenchProvider>
		</InsightProvider>
	);
};
