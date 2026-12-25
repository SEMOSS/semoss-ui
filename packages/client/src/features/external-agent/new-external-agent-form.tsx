import { useId, useState } from "react";
import { useTranslation } from "@semoss/i18n";
import { getResourceNameError } from "@semoss/sdk";
import { useSessionInsight } from "@semoss/sdk/react";
import {
	ImportActions,
	ImportField,
	ImportGrid,
	ImportGridItem,
	ImportSection,
} from "@semoss/shared";
import { Button } from "@semoss/ui/button";
import { Input } from "@semoss/ui/input";
import { Spinner } from "@semoss/ui/spinner";
import { Textarea } from "@semoss/ui/textarea";
import { toast } from "@semoss/ui/toast";
import { getErrorMessage } from "@semoss/utility/error";
import {
	buildAddExternalAgentPixel,
	EMPTY_EXTERNAL_AGENT_CONNECTION,
	isConnectionComplete,
} from "./external-agent-connection";
import { ExternalAgentConnectionFields } from "./external-agent-connection-fields";

/** Props for {@link NewExternalAgentForm}. */
interface NewExternalAgentFormProps {
	/** Called with the new agent's id. */
	onCreated: (agentId: string) => void;
}

/**
 * Connects an external agent: where it is, how to sign in to it, and what it
 * is called here. A connection that is tested fills in the name and the
 * description the agent gives itself.
 */
export const NewExternalAgentForm = ({
	onCreated,
}: NewExternalAgentFormProps) => {
	const { t } = useTranslation("agent");
	const { run: runPixel } = useSessionInsight();
	const id = useId();
	const [connection, setConnection] = useState(
		EMPTY_EXTERNAL_AGENT_CONNECTION,
	);
	const [name, setName] = useState("");
	const [description, setDescription] = useState("");
	const [hasTried, setHasTried] = useState(false);
	const [isSaving, setIsSaving] = useState(false);
	const nameError = hasTried ? getResourceNameError(name) : null;
	const canSave = Boolean(name.trim()) && isConnectionComplete(connection);

	const handleSubmit = async (): Promise<void> => {
		setHasTried(true);
		if (!canSave || isSaving || getResourceNameError(name)) return;
		setIsSaving(true);
		try {
			const { errors, pixelReturn } = await runPixel<[string]>(
				buildAddExternalAgentPixel(name, description, connection),
			);
			if (errors.length > 0) throw new Error(errors.join(" "));
			onCreated(pixelReturn[0].output);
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
				void handleSubmit();
			}}
		>
			<ExternalAgentConnectionFields
				value={connection}
				onChange={setConnection}
				onTested={(card) => {
					setName((current) => current || card.name);
					setDescription(
						(current) => current || (card.description ?? ""),
					);
				}}
				disabled={isSaving}
			/>
			<ImportSection
				title={t("external.details.title")}
				description={t("external.details.description")}
			>
				<ImportGrid>
					<ImportGridItem wide>
						<ImportField
							htmlFor={`${id}-name`}
							label={t("external.details.name")}
							required
							error={nameError}
						>
							<Input
								id={`${id}-name`}
								value={name}
								aria-invalid={Boolean(nameError)}
								disabled={isSaving}
								onChange={(event) =>
									setName(event.target.value)
								}
								data-testid="external-agent-name"
							/>
						</ImportField>
					</ImportGridItem>
					<ImportGridItem wide>
						<ImportField
							htmlFor={`${id}-description`}
							label={t("about.description")}
						>
							<Textarea
								id={`${id}-description`}
								value={description}
								rows={3}
								disabled={isSaving}
								onChange={(event) =>
									setDescription(event.target.value)
								}
								data-testid="external-agent-description"
							/>
						</ImportField>
					</ImportGridItem>
				</ImportGrid>
			</ImportSection>
			<ImportActions>
				<Button
					type="submit"
					disabled={!canSave || isSaving}
					data-testid="external-agent-create"
				>
					{isSaving ? <Spinner /> : null}
					{t("external.create")}
				</Button>
			</ImportActions>
		</form>
	);
};
