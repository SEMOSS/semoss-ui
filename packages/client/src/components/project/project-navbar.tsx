import { ChevronRightIcon, ExternalLink } from "lucide-react";
import { observer } from "mobx-react-lite";
import type React from "react";
import { Link } from "react-router";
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
import { useProject } from "@/hooks/use-project";
import { NavbarHeader } from "../shared/navbar-header";
import { NavbarLeft } from "../shared/navbar-left";
import { NavbarRight } from "../shared/navbar-right";

interface ProjectNavbarProps {
	/** Actions to render on the right side of the navbar */
	actions?: React.ReactNode;
}

/**
 * The project editor's top bar: breadcrumbs back to the catalog and the project, the editor's
 * actions, and for apps an `outline` Open link to view mode in a new tab, per the board.
 */
export const ProjectNavbar: React.FC<ProjectNavbarProps> = observer(
	({ actions }) => {
		const { catalog, project, type } = useProject();
		const isApp = type === "BLOCKS" || type === "CODE";

		return (
			<>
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
								<BreadcrumbLink
									render={
										<Link
											to={`${catalog.path}/${project.project_id}`}
										/>
									}
								>
									{project.project_display_name ||
										project.project_name}
								</BreadcrumbLink>
							</BreadcrumbItem>
							<BreadcrumbSeparator>
								<ChevronRightIcon />
							</BreadcrumbSeparator>
							<BreadcrumbItem>
								<BreadcrumbPage>Edit</BreadcrumbPage>
							</BreadcrumbItem>
						</BreadcrumbList>
					</Breadcrumb>
				</NavbarLeft>
				<NavbarRight>
					{actions}
					{isApp && (
						<Tooltip>
							<TooltipTrigger
								render={
									<Button
										aria-label={
											"Open app in view mode (new tab)"
										}
										variant="outline"
										render={
											<Link
												to={`${catalog.path}/${encodeURIComponent(project.project_id)}/view`}
												target="_blank"
												rel="noopener noreferrer"
												aria-label="Open app in view mode (opens in a new tab)"
											/>
										}
										nativeButton={false}
										role="link"
									/>
								}
							>
								<ExternalLink aria-hidden="true" />
								Open
							</TooltipTrigger>
							<TooltipContent>
								Open app in view mode (new tab)
							</TooltipContent>
						</Tooltip>
					)}
				</NavbarRight>
			</>
		);
	},
);
