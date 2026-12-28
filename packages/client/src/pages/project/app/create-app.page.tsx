import { ChevronRight, UploadIcon } from "lucide-react";
import { useState } from "react";
import { Link, Navigate } from "react-router";
import type { Variable } from "@semoss/renderer";
import { STATE_VERSION } from "@semoss/renderer/version";
import { useSession } from "@semoss/sdk/react";
import {
	Breadcrumb,
	BreadcrumbItem,
	BreadcrumbLink,
	BreadcrumbList,
	BreadcrumbPage,
	BreadcrumbSeparator,
} from "@semoss/ui/breadcrumb";
import { Button } from "@semoss/ui/button";
import { H4, P } from "@semoss/ui/typography";
import { NewAppModal } from "@/components/app/new-app-modal";
import { LandingHeader } from "@/components/landing/landing-header";
import { UploadProjectDialog } from "@/components/project/upload-project-dialog";
import { NavbarHeader } from "@/components/shared/navbar-header";
import { NavbarLeft } from "@/components/shared/navbar-left";
import { useAdminMode } from "@/hooks/useAdminMode";
import { useNavigate } from "@/hooks/useNavigate";
import {
	BASE_APP_QUERIES,
	BASE_APP_VARIABLES,
	BASE_PAGE_BLOCKS,
} from "../../app/app.constants";

/**
 * New App: pick the kind of app to build, or upload one, then open it in its
 * editor. Users who cannot add projects go home.
 */
export const CreateAppPage = () => {
	const navigate = useNavigate();

	const isAdmin = useSession((state) => state.user?.isAdmin === true);
	const canPerform = useSession((state) => state.canPerform);
	const adminMode = useAdminMode();

	const [isUploadOpen, setIsUploadOpen] = useState(false);
	const [newAppOptions, setNewAppOptions] = useState<
		React.ComponentProps<typeof NewAppModal>["options"] | null
	>(null);

	const isNameOpen = !!newAppOptions;

	/**
	 * Navigate to the app and open it
	 *
	 * appId - appId of the app
	 */
	const navigateApp = (appId: string, isAutomation = false) => {
		if (!appId) {
			return;
		}

		navigate(
			isAutomation ? `/automation/${appId}/edit` : `/app/${appId}/edit`,
		);
	};
	const isRestricted = !canPerform("PROJECT", "add");

	if (isRestricted) {
		return <Navigate to="/" replace />;
	}
	return (
		<>
			<NavbarLeft>
				<NavbarHeader logo={null} />
				<Breadcrumb>
					<BreadcrumbList>
						<BreadcrumbItem>
							<BreadcrumbLink render={<Link to="../" />}>
								App Catalog
							</BreadcrumbLink>
						</BreadcrumbItem>
						<BreadcrumbSeparator>
							<ChevronRight />
						</BreadcrumbSeparator>
						<BreadcrumbItem>
							<BreadcrumbPage>New</BreadcrumbPage>
						</BreadcrumbItem>
					</BreadcrumbList>
				</Breadcrumb>
			</NavbarLeft>
			<div className="flex flex-col gap-4">
				{isUploadOpen ? (
					<UploadProjectDialog
						open={isUploadOpen}
						type="APP"
						handleClose={(appId) => {
							if (appId) {
								navigateApp(appId);
							}
							setIsUploadOpen(false);
						}}
					/>
				) : null}

				{isNameOpen ? (
					<NewAppModal
						open={isNameOpen}
						options={newAppOptions}
						onClose={(appId) => {
							if (appId) {
								navigateApp(
									appId,
									newAppOptions?.type === "automation",
								);
							} else {
								// close the modal
								setNewAppOptions(null);
							}
						}}
					/>
				) : null}

				<div className="flex flex-row items-center justify-between gap-2">
					<H4>New App</H4>
					<Button
						variant="outline"
						data-testid={"createAppSection-upload-btn"}
						onClick={() => setIsUploadOpen(true)}
					>
						<UploadIcon />
						Upload
					</Button>
				</div>
				<P className="text-muted-foreground mb-3">
					In a platform where data drives decisions, apps are how data
					come to life. Whether you're a developer, data engineer, or
					product owner, this page helps you build, organize, and
					share interactive experiences — from drag-and-drop layouts
					to custom code and agent-powered workflows — so your team
					can turn data into action.
				</P>
				<div className="flex w-full flex-col gap-4">
					<LandingHeader
						isAdmin={isAdmin && adminMode}
						onCreate={(type) => {
							if (type === "blocks") {
								setNewAppOptions({
									type: "blocks",
									state: {
										version: STATE_VERSION,
										variables: BASE_APP_VARIABLES as Record<
											string,
											Variable
										>,
										queries: BASE_APP_QUERIES,
										blocks: BASE_PAGE_BLOCKS,
										executionOrder: [],
									},
								});
							} else if (type === "code") {
								setNewAppOptions({
									type: "code",
								});
							} else if (type === "agent") {
								navigate("/app/new/prompt");
							} else if (type === "automation") {
								setNewAppOptions({
									type: "automation",
								});
							}
						}}
					/>
				</div>
			</div>
		</>
	);
};
