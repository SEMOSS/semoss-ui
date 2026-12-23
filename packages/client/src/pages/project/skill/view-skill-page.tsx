// biome-ignore-all lint/correctness/useExhaustiveDependencies: TODO

import { ChevronRightIcon, InfoIcon, PencilIcon } from "lucide-react";
import { observer } from "mobx-react-lite";
import { useEffect, useState } from "react";
import { Link, useNavigate } from "react-router";
import { InsightProvider, runPixel } from "@semoss/sdk/react";
import {
	Breadcrumb,
	BreadcrumbItem,
	BreadcrumbLink,
	BreadcrumbList,
	BreadcrumbPage,
	BreadcrumbSeparator,
} from "@semoss/ui/breadcrumb";
import { Button } from "@semoss/ui/button";
import { Spinner } from "@semoss/ui/spinner";
import { toast } from "@semoss/ui/toast";
import { Tooltip, TooltipContent, TooltipTrigger } from "@semoss/ui/tooltip";
import { NavbarHeader, NavbarLeft, NavbarRight } from "@/components/shared";
import { SkillPublicFiles } from "@/components/skill";
import { usePage, useProject } from "@/hooks";

export const ViewSkillPage = observer(() => {
	const navigate = useNavigate();
	const { project, catalog, permission } = useProject();

	const [insightId, setInsightId] = useState<string | null>(null);

	usePage({
		showNavbarLogo: false,
	});

	useEffect(() => {
		// clear out the old insight; SkillPublicFiles is keyed on the project,
		// so its own selection resets with it
		setInsightId(null);

		runPixel(`LoadApp("${project.project_id}")`, "new")
			.then((response) => {
				setInsightId(response.insightId);
			})
			.catch((e) => {
				toast.add({ title: e.message, type: "error" });
				navigate("/");
			});
	}, [project.project_id]);

	if (!insightId || !project.project_id) {
		return (
			<div className="absolute inset-0 flex flex-1 items-center justify-center">
				<Spinner />
			</div>
		);
	}

	return (
		<>
			<NavbarLeft>
				<NavbarHeader logo={null} />
				<Breadcrumb>
					<BreadcrumbList>
						<BreadcrumbItem>
							<BreadcrumbLink render={<Link to={catalog.path} />}>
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
						data-testid={"viewSkillPage-edit-btn"}
						render={<Link to={`../edit`} />}
						nativeButton={false}
					>
						<PencilIcon className="mr-1 size-4" />
						Edit
					</Button>
				)}
			</NavbarRight>
			<div className="w-full pb-2">
				<InsightProvider
					options={{ insightId: insightId }}
					destroyOnUnmount={false}
				>
					<SkillPublicFiles
						key={project.project_id}
						projectId={project.project_id}
						insightId={insightId}
					/>
				</InsightProvider>
			</div>
		</>
	);
});
