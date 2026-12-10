import { ChevronRightIcon, InfoIcon, PencilIcon } from "lucide-react";
import { Link } from "react-router";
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
import { NavbarHeader, NavbarLeft, NavbarRight } from "@/components/shared";
import {
	NOTEBOOK_VIEW_WORKBENCH_COMPONENTS,
	NotebookViewWorkbench,
} from "@/components/workbench";
import { WorkbenchProvider } from "@/contexts";
import { usePage, useProject } from "@/hooks";

/**
 * Read-only surface for a NOTEBOOK project. Owns the insight (bound to the
 * project so pixels run in its context) and its own workbench store, kept
 * separate from the editable workbench's.
 */
export const ViewNotebookPage = () => {
	const { project, catalog, permission } = useProject();

	usePage({
		showNavbarLogo: false,
	});

	return (
		<InsightProvider options={{ app: project.project_id }}>
			<WorkbenchProvider components={NOTEBOOK_VIEW_WORKBENCH_COMPONENTS}>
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
					<Tooltip>
						<TooltipTrigger
							render={
								<Button
									aria-label={"Settings"}
									variant="ghost"
									size="icon"
									data-testid={"settings"}
									render={<Link to={`..`} />}
									nativeButton={false}
								/>
							}
						>
							<InfoIcon className="size-4" />
						</TooltipTrigger>
						<TooltipContent>Settings</TooltipContent>
					</Tooltip>
					{(permission === "OWNER" || permission === "EDIT") && (
						<Button
							variant="default"
							size="sm"
							data-testid={"viewNotebookPage-edit-btn"}
							render={<Link to={`../edit`} />}
							nativeButton={false}
						>
							<PencilIcon className="mr-1 size-4" />
							Edit
						</Button>
					)}
				</NavbarRight>
				<NotebookViewWorkbench variant="view" />
			</WorkbenchProvider>
		</InsightProvider>
	);
};
