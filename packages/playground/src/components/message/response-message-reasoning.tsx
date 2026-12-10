import { useState } from "react";
import { useTranslation } from "@semoss/i18n";
import { Markdown } from "@semoss/ui/markdown";
import { Spinner } from "@semoss/ui/spinner";
import {
	TraceCollapsible,
	TraceCollapsibleContent,
	TraceCollapsibleTrigger,
	TraceLine,
	TraceTitle,
} from "@semoss/ui/trace";

/** Props for {@link ResponseMessageReasoning}. */
interface ResponseMessageReasoningProps {
	/** The reasoning the model wrote, as Markdown. */
	thinking: string;
	/** Whether the model is still reasoning, which shows a spinner beside the label. */
	isStreaming: boolean;
}

/**
 * A reply's reasoning as a Trace step, collapsed so it never displaces the answer. It stands in
 * for the shared chat reasoning row so the room draws every step in one trace style.
 */
export function ResponseMessageReasoning({
	thinking,
	isStreaming,
}: ResponseMessageReasoningProps) {
	const { t } = useTranslation("transcript");
	const [isOpen, setIsOpen] = useState(false);

	return (
		<TraceCollapsible open={isOpen} onOpenChange={setIsOpen}>
			<TraceCollapsibleTrigger>
				<TraceLine status={isStreaming ? "running" : "done"}>
					<TraceTitle>{t("reasoning")}</TraceTitle>
					{isStreaming && <Spinner aria-hidden="true" />}
				</TraceLine>
			</TraceCollapsibleTrigger>
			<TraceCollapsibleContent className="max-h-64 overflow-auto">
				<Markdown dir="auto">{thinking}</Markdown>
			</TraceCollapsibleContent>
		</TraceCollapsible>
	);
}
