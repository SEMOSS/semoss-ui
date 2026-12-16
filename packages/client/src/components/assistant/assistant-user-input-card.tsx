import { useMemo } from "react";
import { useTranslation } from "@semoss/i18n";
import { parseUserInputRequest } from "@semoss/sdk";
import { LocalizedAgentUserInputCard } from "@semoss/shared";
import { useAssistant } from "@/hooks/use-assistant";
import type { BuildPendingAction, BuildRun } from "@/stores/assistant";

interface AssistantUserInputCardProps {
	/** The run awaiting the user's answers */
	run: BuildRun;

	/** The pending RequestUserInput action whose args define the form */
	action: BuildPendingAction;
}

/**
 * Workbench-specific wiring around the platform-shared AgentUserInputCard:
 * parses this action's args and submits answers back through the
 * workbench's own respondUserInput.
 *
 * @name AssistantUserInputCard
 * @param run - The run awaiting the user's answers.
 * @param action - The pending RequestUserInput action defining the form.
 * @return The user-input form card, or an invalid-request notice.
 */
export const AssistantUserInputCard = ({
	run,
	action,
}: AssistantUserInputCardProps) => {
	const { t } = useTranslation("mcp");
	const respondUserInput = useAssistant((state) => state.respondUserInput);
	const request = useMemo(() => parseUserInputRequest(action), [action]);

	if (!request) {
		return (
			<div className="border-border bg-card text-destructive rounded-lg border p-3 text-xs">
				{t("userInput.invalidRequest", {
					defaultValue:
						"The assistant sent an invalid input request and it cannot be displayed.",
				})}
			</div>
		);
	}

	return (
		<LocalizedAgentUserInputCard
			request={request}
			disabled={!action.actionId}
			onSubmit={(answers) => {
				if (!action.actionId) {
					throw new Error(
						"This input request is missing its action ID.",
					);
				}
				return respondUserInput(run.runId, action.actionId, answers);
			}}
		/>
	);
};
