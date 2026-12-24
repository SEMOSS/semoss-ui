import { useState } from "react";
import { useTranslation } from "@semoss/i18n";
import {
	useConfig,
	usePixel,
	useSession,
	useSessionInsight,
} from "@semoss/sdk/react";
import { ImportActions, ImportHeader } from "@semoss/shared";
import { Alert, AlertDescription } from "@semoss/ui/alert";
import { Button } from "@semoss/ui/button";
import { Spinner } from "@semoss/ui/spinner";
import { toast } from "@semoss/ui/toast";
import { getErrorMessage } from "@semoss/utility/error";
import {
	buildSetExternalAgentPixel,
	EMPTY_EXTERNAL_AGENT_CONNECTION,
	type ExternalAgentConnection,
	isConnectionComplete,
	type SavedExternalAgent,
} from "./external-agent-connection";
import { ExternalAgentConnectionFields } from "./external-agent-connection-fields";

/** Props for {@link EditExternalAgent}. */
interface EditExternalAgentProps {
	/** The agent's id. */
	workspaceId: string;
	/** Its name. */
	name: string;
	/** Whether the user owns it; only owners change the connection. */
	isOwner: boolean;
}

/** An external agent's editor: its connection, which its owners can change. */
export const EditExternalAgent = ({
	workspaceId,
	name,
	isOwner,
}: EditExternalAgentProps) => {
	const { t } = useTranslation("agent");
	const { run: runPixel } = useSessionInsight();
	const isAdmin = useSession((state) => state.user?.isAdmin === true);
	const isAdminOnly = useConfig((state) => state.isExternalAgentAdminOnly());
	const saved = usePixel<SavedExternalAgent>(
		`GetExternalAgent(workspaceId=${JSON.stringify([workspaceId])});`,
	);
	const [edited, setEdited] = useState<ExternalAgentConnection | null>(null);
	const [isSaving, setIsSaving] = useState(false);

	if (saved.status === "ERROR") {
		return (
			<Alert variant="destructive">
				<AlertDescription>{t("external.loadError")}</AlertDescription>
			</Alert>
		);
	}
	if (saved.status !== "SUCCESS" || !saved.data) {
		return (
			<div className="flex w-full items-center justify-center py-12">
				<Spinner />
			</div>
		);
	}

	const current = saved.data;
	const value: ExternalAgentConnection = edited ?? {
		address: current.address,
		authType: current.auth_type,
		authHeader:
			current.auth_header || EMPTY_EXTERNAL_AGENT_CONNECTION.authHeader,
		authToken: "",
	};
	// the saved token only goes to the address and sign in it was entered for
	const hasSavedToken =
		Boolean(current.auth_token) &&
		value.address.trim() === current.address &&
		value.authType === current.auth_type &&
		(value.authType !== "api_key" ||
			value.authHeader.trim() === current.auth_header);

	const handleSave = async (): Promise<void> => {
		setIsSaving(true);
		try {
			const { errors } = await runPixel(
				buildSetExternalAgentPixel(workspaceId, value),
			);
			if (errors.length > 0) throw new Error(errors.join(" "));
			toast.add({ type: "success", title: t("external.saved") });
			setEdited(null);
			saved.refresh();
		} catch (error) {
			toast.add({
				type: "error",
				title: getErrorMessage(error, t("external.saveError")),
			});
		} finally {
			setIsSaving(false);
		}
	};

	return (
		<form
			className="flex flex-col gap-4"
			autoComplete="off"
			onSubmit={(event) => {
				event.preventDefault();
				void handleSave();
			}}
		>
			<ImportHeader title={name} description={t("external.about")} />
			<ExternalAgentConnectionFields
				value={value}
				onChange={setEdited}
				workspaceId={workspaceId}
				hasSavedToken={hasSavedToken}
				canSetAddress={isAdmin || !isAdminOnly}
				lockedReason={
					isOwner ? undefined : t("external.connection.ownerOnly")
				}
				disabled={isSaving}
			/>
			{isOwner ? (
				<ImportActions>
					<Button
						type="submit"
						disabled={
							!edited ||
							isSaving ||
							!isConnectionComplete(value, hasSavedToken)
						}
						data-testid="external-agent-save"
					>
						{isSaving ? <Spinner /> : null}
						{t("external.save")}
					</Button>
				</ImportActions>
			) : null}
		</form>
	);
};
