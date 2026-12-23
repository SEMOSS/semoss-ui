import { useTranslation } from "@semoss/i18n";
import type { AgentRunSteer } from "@semoss/sdk";
import { Bubble, BubbleContent } from "@semoss/ui/bubble";
import { Message, MessageContent, MessageFooter } from "@semoss/ui/message";

interface AgentQueueSteerMessageProps {
	/** The message, as the room keeps it with the tool results it was read with. */
	steer: AgentRunSteer;
}

/**
 * A message the person sent while the agent worked, shown at the point of the
 * conversation where the agent read it: their own bubble, like a first
 * message's, with a line that says it was sent mid-run.
 */
export const AgentQueueSteerMessage = ({
	steer,
}: AgentQueueSteerMessageProps) => {
	const { t } = useTranslation("transcript");

	// A rich message, as another chat sends, is markup: read here as text
	// only, so nothing in it is run or shown as markup
	const text = steer.userContentFormat
		? (new DOMParser().parseFromString(steer.text, "text/html").body
				.textContent ?? "")
		: steer.text;

	return (
		<Message align="end" className="flex-col items-end">
			<MessageContent className="items-end">
				<Bubble align="end" variant="tinted">
					<BubbleContent dir="auto" className="whitespace-pre-wrap">
						{text}
					</BubbleContent>
				</Bubble>
				<MessageFooter>
					{t("queue.readCaption", { agent: t("queue.agent") })}
				</MessageFooter>
			</MessageContent>
		</Message>
	);
};
