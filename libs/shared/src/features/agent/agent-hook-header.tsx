import { Trash2 } from "lucide-react";
import { useTranslation } from "@semoss/i18n";
import { Button } from "@semoss/ui/button";
import { Tooltip, TooltipContent, TooltipTrigger } from "@semoss/ui/tooltip";
import { InlineCode, Muted, Small } from "@semoss/ui/typography";
import { getAgentHookIcon, useAgentHookCopy } from "./use-agent-labels";

/** Props for the `AgentHookHeader` component. */
export interface AgentHookHeaderProps {
	/** The hook's kind id, e.g. "git_commit". */
	kind: string;
	/** Removes the hook. Omit in view mode. */
	onRemove?: () => void;
}

/** Icon, readable name, raw kind id and description for one agent hook. */
export const AgentHookHeader = ({ kind, onRemove }: AgentHookHeaderProps) => {
	const { t } = useTranslation("agent");
	const { getLabel, getDescription } = useAgentHookCopy();
	const Icon = getAgentHookIcon(kind);
	const label = getLabel(kind);
	const description = getDescription(kind);

	return (
		<div className="flex items-start gap-3">
			<div className="border-border bg-muted flex size-8 shrink-0 items-center justify-center rounded-sm border">
				<Icon aria-hidden="true" className="size-4" />
			</div>
			<div className="flex min-w-0 flex-1 flex-col gap-0.5">
				<div className="flex flex-wrap items-center gap-2">
					<Small>{label}</Small>
					{label !== kind && (
						<InlineCode className="py-0 text-xs">{kind}</InlineCode>
					)}
				</div>
				{description && (
					<Muted className="text-xs font-normal">{description}</Muted>
				)}
			</div>
			{onRemove && (
				<Tooltip>
					<TooltipTrigger
						render={
							<Button
								type="button"
								variant="ghost"
								size="icon-sm"
								aria-label={t("hooks.remove", { label })}
								onClick={onRemove}
							/>
						}
					>
						<Trash2 aria-hidden="true" />
					</TooltipTrigger>
					<TooltipContent>{t("hooks.removeTooltip")}</TooltipContent>
				</Tooltip>
			)}
		</div>
	);
};
