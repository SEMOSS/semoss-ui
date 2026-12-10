import type { ReactElement } from "react";
import { Tooltip, TooltipContent, TooltipTrigger } from "@semoss/ui/tooltip";
import { Small } from "@semoss/ui/typography";
import type { ConversationTool } from "@/features/messages/types/message";

/** A bounded error preview; the inspector retains the complete error/output. */
function failurePreview(tool: ConversationTool): string {
	const text = (
		tool.error?.trim() ||
		tool.output?.trim() ||
		"No error details were provided."
	).replace(/\s+/g, " ");
	const characters = Array.from(text);
	return characters.length > 240
		? `${characters.slice(0, 240).join("")}…`
		: text;
}

/**
 * Failure details on hover or focus, with complete errors in the inspector. `children` must be a
 * single `Button` element: it becomes the tooltip trigger.
 */
export function ToolFailureTooltip({
	tools,
	children,
}: {
	tools: ConversationTool[];
	children: ReactElement;
}) {
	const failures = tools.filter((tool) => tool.status === "FAILED");
	const hasFailures = failures.length > 0;
	return (
		<Tooltip>
			<TooltipTrigger render={children} />
			{hasFailures && (
				<TooltipContent
					side="bottom"
					align="start"
					sideOffset={8}
					className="w-80 max-w-(--available-width) space-y-2 text-start motion-reduce:animate-none"
				>
					{failures.slice(0, 3).map((tool) => (
						<div key={tool.id} className="space-y-1">
							<Small className="block text-xs leading-5 font-medium wrap-anywhere">
								{tool.title || tool.name} failed
							</Small>
							<Small className="block text-xs leading-5 font-normal wrap-anywhere">
								{failurePreview(tool)}
							</Small>
						</div>
					))}
					{failures.length > 3 && (
						<Small className="block text-xs font-normal">
							And {failures.length - 3} more failed{" "}
							{failures.length === 4 ? "tool" : "tools"}.
						</Small>
					)}
					<Small className="block text-xs font-normal">
						Open tool details for the full error.
					</Small>
				</TooltipContent>
			)}
		</Tooltip>
	);
}
