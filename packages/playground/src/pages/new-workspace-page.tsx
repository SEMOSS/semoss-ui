import { observer } from "mobx-react-lite";
import { useState } from "react";
import { useNavigate } from "react-router";
import { useTranslation } from "@semoss/i18n";
import { getResourceNameError } from "@semoss/sdk";
import { useSessionPixel } from "@semoss/sdk/react";
import {
	AGENT_FORM_DEFAULT_VALUES,
	type AgentDefaultTool,
	AgentForm,
	type AgentFormValues,
	ImportActions,
	ImportHeader,
} from "@semoss/shared";
import { Alert, AlertDescription } from "@semoss/ui/alert";
import { Button } from "@semoss/ui/button";
import { Spinner } from "@semoss/ui/spinner";
import { toast } from "@semoss/ui/toast";
import { useChat } from "@/hooks/use-chat";
import { useRoot } from "@/hooks/use-root";
import { getPlaygroundAgentLinks } from "@/utility/mcp-utils";

/**
 * Renders the NewWorkspacePage for creating new agents.
 *
 * The shared import header, the shared agent form and a Create action at the
 * end, laid out like the client's New Agent page so both apps match the board.
 * Members are managed from the edit page once the agent exists.
 */
export const NewWorkspacePage = observer(() => {
	const { t } = useTranslation(["workspace", "notifications", "agent"]);
	const navigate = useNavigate();
	const { chat } = useChat();
	const { root } = useRoot();
	const featureFlags = root.theme.featureFlags;

	const [formValues, setFormValues] = useState<AgentFormValues>(
		AGENT_FORM_DEFAULT_VALUES,
	);
	const [isSaving, setIsSaving] = useState(false);
	const [saveError, setSaveError] = useState<string | null>(null);
	const [hasTriedCreate, setHasTriedCreate] = useState(false);

	// The built-in tool catalog and hook kinds are deployment-level, so they
	// are available before the agent exists
	const formOptions = useSessionPixel<{
		default_tools?: AgentDefaultTool[];
		known_hook_kinds?: string[];
	}>("GetAgentFormOptions();");
	const isLoadingOptions =
		formOptions.status === "INITIAL" || formOptions.status === "LOADING";
	// the agent is created with the name trimmed
	const nameError = hasTriedCreate
		? getResourceNameError(formValues.name.trim())
		: null;

	const handleCreate = async () => {
		const name = formValues.name.trim();
		if (isSaving || isLoadingOptions || !name) return;
		setHasTriedCreate(true);
		if (getResourceNameError(name)) return;
		setIsSaving(true);
		setSaveError(null);
		try {
			const { workspaceId, settingsFailed } = await chat.createAgent({
				...formValues,
				name,
			});
			if (settingsFailed) {
				toast.add({
					type: "error",
					title: t("agent:form.createSettingsFailed"),
				});
			}
			navigate(`/agent/${workspaceId}`);
		} catch (err) {
			// The form keeps its values, so a retry sends the same configuration
			setSaveError(
				err instanceof Error && err.message
					? err.message
					: t("notifications:workspace.saveError"),
			);
		} finally {
			setIsSaving(false);
		}
	};

	return (
		<div className="@container h-full w-full overflow-y-auto">
			<div className="mx-auto flex w-full max-w-5xl flex-col gap-4 px-4 py-6 sm:px-6">
				<ImportHeader
					initials="AG"
					title={t("agent:new.title")}
					description={t("agent:new.subtitle")}
				/>

				{saveError && (
					<Alert variant="destructive">
						<AlertDescription>{saveError}</AlertDescription>
					</Alert>
				)}

				{isLoadingOptions ? (
					<div className="flex w-full items-center justify-center py-12">
						<Spinner />
					</div>
				) : (
					<AgentForm
						data={AGENT_FORM_DEFAULT_VALUES}
						onChange={setFormValues}
						disabled={isSaving}
						knownHookKinds={
							formOptions.data?.known_hook_kinds ?? []
						}
						defaultTools={formOptions.data?.default_tools ?? []}
						links={getPlaygroundAgentLinks(
							featureFlags.showPlatformLinks,
						)}
						showName
						nameError={nameError}
						enableKnowledgeMCP={featureFlags.enableKnowledgeMCP}
						showSystemTools={featureFlags.showSystemTools}
						showSystemSkills={featureFlags.showSystemSkills}
						className="p-0"
					/>
				)}

				<ImportActions>
					<Button
						type="button"
						onClick={handleCreate}
						disabled={
							isSaving ||
							isLoadingOptions ||
							!formValues.name.trim()
						}
						data-testid="workspace-new-page--create-btn"
					>
						{t("workspace:actions.create")}
					</Button>
				</ImportActions>
			</div>
		</div>
	);
});
