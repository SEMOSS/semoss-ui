import { ChevronRight, UploadIcon } from "lucide-react";
import { useState } from "react";
import { Link } from "react-router";
import { useTranslation } from "@semoss/i18n";
import { getResourceNameError } from "@semoss/sdk";
import {
	useConfig,
	usePixel,
	useSession,
	useSessionInsight,
} from "@semoss/sdk/react";
import {
	AGENT_FORM_DEFAULT_VALUES,
	type AgentDefaultTool,
	AgentForm,
	type AgentFormValues,
	agentNeedsFollowUpEdit,
	buildAddWorkspacePixel,
	buildEditWorkspacePixel,
	ImportActions,
	ImportHeader,
} from "@semoss/shared";
import {
	Breadcrumb,
	BreadcrumbItem,
	BreadcrumbLink,
	BreadcrumbList,
	BreadcrumbPage,
	BreadcrumbSeparator,
} from "@semoss/ui/breadcrumb";
import { Button } from "@semoss/ui/button";
import { Progress } from "@semoss/ui/progress";
import { Spinner } from "@semoss/ui/spinner";
import { toast } from "@semoss/ui/toast";
import { UploadProjectDialog } from "@/components/project/upload-project-dialog";
import { NavbarHeader } from "@/components/shared/navbar-header";
import { NavbarLeft } from "@/components/shared/navbar-left";
import {
	type AgentSource,
	AgentSourceChoice,
} from "@/features/external-agent/agent-source-choice";
import { NewExternalAgentForm } from "@/features/external-agent/new-external-agent-form";
import { useNavigate } from "@/hooks/useNavigate";
import { CLIENT_AGENT_LINKS } from "@/utility/mcp-utils";

/**
 * New Agent: create an agent from the agent form, or upload one, then open it
 * in its editor; or connect an external agent, for those who may.
 */
export const CreateAgentPage = () => {
	const { t } = useTranslation(["agent", "common"]);
	const navigate = useNavigate();
	const { run: runPixel } = useSessionInsight();
	const [isUploadOpen, setIsUploadOpen] = useState(false);
	const [isLoading, setIsLoading] = useState(false);
	const [source, setSource] = useState<AgentSource>("build");
	const isAdmin = useSession((state) => state.user?.isAdmin === true);
	const isExternalAdminOnly = useConfig((state) =>
		state.isExternalAgentAdminOnly(),
	);
	const canConnect = isAdmin || !isExternalAdminOnly;
	const isConnecting = canConnect && source === "connect";
	const [hasTriedCreate, setHasTriedCreate] = useState(false);
	const [formValues, setFormValues] = useState<AgentFormValues>(
		AGENT_FORM_DEFAULT_VALUES,
	);

	// The built-in tool catalog and hook kinds are deployment-level, so they
	// are available before the agent exists
	const formOptions = usePixel<{
		default_tools?: AgentDefaultTool[];
		known_hook_kinds?: string[];
	}>("GetAgentFormOptions();");
	const nameError = hasTriedCreate
		? getResourceNameError(formValues.name)
		: null;

	const navigateAgent = (appId: string) => {
		if (!appId) return;
		navigate(`/agent/${appId}/edit`);
	};

	const onCreate = async () => {
		if (isLoading || !formValues.name.trim()) return;
		setHasTriedCreate(true);
		if (getResourceNameError(formValues.name)) return;
		try {
			setIsLoading(true);

			const { errors, pixelReturn } = await runPixel<[string]>(
				buildAddWorkspacePixel(formValues),
			);

			if (errors.length > 0) throw new Error(errors.join(","));

			const agentId = pixelReturn[0].output;
			if (!agentId) throw new Error("Error creating agent");

			// AddWorkspace only takes the basics; save everything else once the
			// agent exists
			if (agentNeedsFollowUpEdit(formValues)) {
				const { errors: settingsErrors } = await runPixel<[unknown]>(
					buildEditWorkspacePixel(agentId, formValues),
				);
				if (settingsErrors.length > 0) {
					console.error(settingsErrors.join(","));
					toast.add({
						title: t("form.createSettingsFailed"),
						type: "error",
					});
				}
			}

			navigateAgent(agentId);
		} catch (e) {
			console.error(e);
			toast.add({
				title: (e as Error).message || "Error creating agent",
				type: "error",
			});
		} finally {
			setIsLoading(false);
		}
	};

	return (
		<>
			<NavbarLeft>
				<NavbarHeader logo={null} />
				<Breadcrumb>
					<BreadcrumbList>
						<BreadcrumbItem>
							<BreadcrumbLink render={<Link to="../" />}>
								Agent Catalog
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
				<ImportHeader
					initials="AG"
					title={t("new.title")}
					description={t("new.subtitle")}
					action={
						<Button
							variant="outline"
							size="sm"
							onClick={() => setIsUploadOpen(true)}
						>
							<UploadIcon />
							{t("common:buttons.upload")}
						</Button>
					}
				/>

				{canConnect ? (
					<AgentSourceChoice value={source} onChange={setSource} />
				) : null}

				{isConnecting ? (
					<NewExternalAgentForm
						onCreated={(agentId) => navigate(`/agent/${agentId}`)}
					/>
				) : formOptions.status === "INITIAL" ||
					formOptions.status === "LOADING" ? (
					<div className="flex w-full items-center justify-center py-12">
						<Spinner />
					</div>
				) : (
					<AgentForm
						data={AGENT_FORM_DEFAULT_VALUES}
						onChange={setFormValues}
						disabled={isLoading}
						knownHookKinds={
							formOptions.data?.known_hook_kinds ?? []
						}
						defaultTools={formOptions.data?.default_tools ?? []}
						links={CLIENT_AGENT_LINKS}
						showName
						isNew
						nameError={nameError}
						className="px-0"
					/>
				)}

				{isConnecting ? null : (
					<ImportActions>
						<Button
							type="button"
							onClick={onCreate}
							disabled={!formValues.name.trim() || isLoading}
						>
							{t("common:buttons.create")}
						</Button>
					</ImportActions>
				)}
				{isLoading && <Progress value={null} className="h-1" />}
				{isUploadOpen && (
					<UploadProjectDialog
						type="AGENT"
						open={isUploadOpen}
						handleClose={(appId) => {
							if (appId) navigateAgent(appId);
							setIsUploadOpen(false);
						}}
					/>
				)}
			</div>
		</>
	);
};
