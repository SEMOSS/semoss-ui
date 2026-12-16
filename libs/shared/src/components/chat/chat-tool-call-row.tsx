import { CheckIcon, XCircleIcon } from "lucide-react";
import { useTranslation } from "@semoss/i18n";
import { Spinner } from "@semoss/ui/spinner";
import {
	Trace,
	TraceDescription,
	TraceIcon,
	TraceLine,
	TraceTitle,
} from "@semoss/ui/trace";

/** Where a tool call is. */
export type ChatToolCallStatus = "running" | "completed" | "failed";

export interface ChatToolCallRowProps {
	/** The tool's name. */
	name: string;
	/** Where the call is. */
	status: ChatToolCallStatus;
}

/**
 * A tool call in a reply, shown as a ui `Trace` line by name and status. It only displays the
 * call: a chat that runs or approves tools draws its own interactive row.
 */
export const ChatToolCallRow = ({ name, status }: ChatToolCallRowProps) => {
	const { t } = useTranslation("transcript");
	return (
		<Trace>
			<TraceLine
				status={
					status === "running"
						? "running"
						: status === "failed"
							? "error"
							: "done"
				}
			>
				<TraceIcon>
					{status === "running" ? (
						<Spinner />
					) : status === "completed" ? (
						<CheckIcon />
					) : (
						<XCircleIcon />
					)}
				</TraceIcon>
				<TraceTitle>{name}</TraceTitle>
				<TraceDescription>{t(`toolStatus.${status}`)}</TraceDescription>
			</TraceLine>
		</Trace>
	);
};
