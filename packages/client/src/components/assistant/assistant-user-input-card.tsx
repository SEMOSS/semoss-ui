import { useMemo } from "react";
import { useTranslation } from "@semoss/i18n";
import { parseUserInputRequest } from "@semoss/sdk";
import {
	AgentUserInputCard,
	type AgentUserInputCardLabels,
	DEFAULT_AGENT_USER_INPUT_CARD_LABELS,
} from "@semoss/ui/agent-user-input-card";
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
	// the card's own English strings are the fallbacks until a locale has the keys
	const labels = Object.fromEntries(
		Object.entries(DEFAULT_AGENT_USER_INPUT_CARD_LABELS).map(
			([key, fallback]) => [
				key,
				typeof fallback === "string"
					? t(`userInput.${key}`, { defaultValue: fallback })
					: (questions: string[]) =>
							t(`userInput.${key}`, {
								questions: questions.join(", "),
								defaultValue: fallback(questions),
							}),
			],
		),
	) as unknown as AgentUserInputCardLabels;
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
		<AgentUserInputCard
			request={request}
			labels={labels}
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
