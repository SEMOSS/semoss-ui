// biome-ignore-all lint/correctness/useExhaustiveDependencies: TODO

import {
	Bookmark,
	ChevronRightIcon,
	InfoIcon,
	Pencil,
	Share2,
} from "lucide-react";
import { observer } from "mobx-react-lite";
import { lazy, Suspense, useEffect, useState } from "react";
import { Link } from "react-router";
import { runPixel } from "@semoss/sdk/react";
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
import { setProjectFavorite } from "@/api";
import { ShareAppDialog } from "@/components/ui/share/share-app-dialog";
import { useNavigate } from "@/hooks/useNavigate";

const Renderer = lazy(() =>
	import("@semoss/renderer").then((m) => ({ default: m.Renderer })),
);
const CodeRenderer = lazy(() =>
	import("@/components/project").then((m) => ({
		default: m.CodeRenderer,
	})),
);

import { usePage, useProject } from "@/hooks";
import { NavbarHeader, NavbarLeft, NavbarRight } from "../../components/shared";

const AppViewLoadingState = () => {
	return (
		<div className="bg-background/50 absolute inset-0 z-[1501] flex items-center justify-center">
			<Spinner className="size-4" />
		</div>
	);
};

export const ViewAppPage = observer(() => {
	const { project, permission, catalog, type } = useProject();

	const navigate = useNavigate();

	const [insightId, setInsightId] = useState<string | undefined>(undefined);
	const [isShareOpen, setIsShareOpen] = useState<boolean>(false);
	const [bookmarked, setBookmarked] = useState<boolean>(false);

	const handleBookmark = (status: boolean) => {
		setBookmarked(status);
		setProjectFavorite(project.project_id, status)
			.then(() => {
				toast.add({
					title: `Project ${bookmarked ? "unbookmarked" : "bookmarked"}`,
					type: "success",
				});
				return;
			})
			.catch((err) => {
				throw Error(err);
			});
	};

	// setup the page
	usePage({
		showNavbarLogo: false,
	});

	useEffect(() => {
		// clear out the old app
		setInsightId(undefined);

		runPixel(`LoadApp("${project.project_id}")`, "new")
			.then((response) => {
				setInsightId(response.insightId);
				setBookmarked(Boolean(project.project_favorite));
			})
			.catch((e) => {
				toast.add({ title: e.message, type: "error" });
				navigate("/");
			});
	}, [project.project_id]);

	// hide the screen while it loads
	if (!insightId) {
		return <AppViewLoadingState />;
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
								aria-label={"Details"}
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
					<TooltipContent>Details</TooltipContent>
				</Tooltip>
				<Tooltip>
					<TooltipTrigger
						render={
							<Button
								aria-label={"Bookmark App"}
								variant="ghost"
								size="icon"
								onClick={() => handleBookmark(!bookmarked)}
								data-testid={"viewAppPage-bookmark-btn"}
							/>
						}
					>
						<Bookmark
							className={`size-4 ${bookmarked ? "fill-primary text-primary" : ""}`}
						/>
					</TooltipTrigger>
					<TooltipContent>Bookmark App</TooltipContent>
				</Tooltip>
				<Tooltip>
					<TooltipTrigger
						render={
							<Button
								aria-label={"Share App"}
								variant="ghost"
								size="icon"
								onClick={() => setIsShareOpen(true)}
								data-testid={"viewAppPage-share-btn"}
							/>
						}
					>
						<Share2 className="size-4" />
					</TooltipTrigger>
					<TooltipContent>Share App</TooltipContent>
				</Tooltip>
				{(permission === "OWNER" || permission === "EDIT") && (
					<Button
						variant="default"
						size="sm"
						data-testid={"viewAppPage-edit-btn"}
						render={<Link to={`../edit`} />}
						nativeButton={false}
					>
						<Pencil className="mr-1 size-4" />
						Edit
					</Button>
				)}
			</NavbarRight>
			<div className="absolute inset-0">
				<Suspense fallback={<AppViewLoadingState />}>
					{type === "BLOCKS" ? (
						<Renderer
							appId={project.project_id}
							insightId={insightId}
						/>
					) : null}
					{type === "CODE" ? (
						<CodeRenderer appId={project.project_id} />
					) : null}
				</Suspense>
			</div>

			<ShareAppDialog
				appId={project.project_id}
				open={isShareOpen}
				onOpenChange={setIsShareOpen}
			/>
		</>
	);
});
