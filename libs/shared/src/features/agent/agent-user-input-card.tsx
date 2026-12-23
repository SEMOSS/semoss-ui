import { useTranslation } from "@semoss/i18n";
import {
	AgentUserInputCard,
	type AgentUserInputCardLabels,
	type AgentUserInputCardProps,
	DEFAULT_AGENT_USER_INPUT_CARD_LABELS,
} from "@semoss/ui/agent-user-input-card";

/** Props of `LocalizedAgentUserInputCard`: the ui card's, with its labels supplied by i18n. */
export type LocalizedAgentUserInputCardProps = Omit<
	AgentUserInputCardProps,
	"labels"
>;

/**
 * The one i18n wrapper over the ui `AgentUserInputCard`, shared by every host (playground,
 * client, collaboration, automation). libs/ui takes its labels as props, so this reads them
 * from the `mcp` namespace's `userInput.*` keys; the card's English defaults stay the fallback
 * until a locale carries a key.
 */
export const LocalizedAgentUserInputCard = (
	props: LocalizedAgentUserInputCardProps,
) => {
	const { t } = useTranslation("mcp");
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

	return <AgentUserInputCard {...props} labels={labels} />;
};
