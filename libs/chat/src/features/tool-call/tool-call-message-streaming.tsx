import { ChevronDown } from "lucide-react";
import { useState } from "react";
import { useTranslation } from "@semoss/i18n";
import { cn, Spinner } from "@semoss/ui/next";
import { formatJson } from "@semoss/utility/json";
import type { ToolCallStore } from "./tool-call.store";
import { useToolCall } from "./use-tool-call";

/** Props for {@link ResponseMessageToolStreaming}. */
interface ResponseMessageToolStreamingProps {
	/** The call that is still streaming in. */
	tool: ToolCallStore;
}

/**
 * Placeholder pill rendered while a tool call is still streaming in. We have
 * the wire id and (eventually) the wire name and partial JSON arguments — but
 * not the friendly title, description, or `_meta` (those arrive in the final
 * sync, at which point the parent swaps this component for the real pill).
 *
 * Clicking the pill expands an inline preview of the accumulating JSON.
 */
export const ResponseMessageToolStreaming = ({
	tool,
}: ResponseMessageToolStreamingProps) => {
	const { t } = useTranslation("tool");
	const [isOpen, setIsOpen] = useState(false);
	const { title, argumentsBuffer } = useToolCall(tool, (current) => ({
		title: current.json.title,
		argumentsBuffer: current.argumentsBuffer,
	}));

	return (
		<div className="border-border bg-sidebar flex flex-col rounded-lg border">
			<div className="flex items-center">
				<button
					type="button"
					className="flex min-w-0 flex-1 items-center gap-3 p-2 text-start"
					onClick={() => setIsOpen((prev) => !prev)}
				>
					<div className="text-muted-foreground flex size-6 shrink-0 items-center justify-center rounded-sm">
						<Spinner />
					</div>
					<div className="-ms-1.5 flex min-w-0 flex-1 items-center gap-2">
						<span
							className="text-muted-foreground truncate text-sm"
							title={title || undefined}
						>
							{title || t("status.loadingTool")}
						</span>
					</div>
					<ChevronDown
						className={cn(
							"text-muted-foreground me-1 size-4 shrink-0 transition-transform",
							isOpen && "rotate-180",
						)}
					/>
				</button>
			</div>

			{isOpen && (
				<div className="border-border border-t p-2">
					<pre className="bg-muted text-muted-foreground max-h-48 overflow-auto rounded p-2 font-mono text-xs break-all whitespace-pre-wrap">
						{formatJson(argumentsBuffer) || (
							<span className="italic">
								{t("status.waitingForArguments")}
							</span>
						)}
					</pre>
				</div>
			)}
		</div>
	);
};
