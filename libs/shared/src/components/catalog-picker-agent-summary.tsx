import { Bot } from "lucide-react";
import { useTranslation } from "@semoss/i18n";
import { Button } from "@semoss/ui/button";
import { Popover, PopoverContent, PopoverTrigger } from "@semoss/ui/popover";

/** Props for the `CatalogPickerAgentSummary` component. */
export interface CatalogPickerAgentSummaryProps {
	/** The entries the agent brings, named in the popover. */
	items: readonly { id: string; name: string }[];
}

/**
 * The chip in a catalog picker's tray for everything the agent brings. One chip
 * counts them all, since none of them can be removed in the picker. Their names
 * are in a popover rather than a tooltip, because a tooltip never opens on touch.
 */
export const CatalogPickerAgentSummary = ({
	items,
}: CatalogPickerAgentSummaryProps) => {
	const { t } = useTranslation("common");
	const label = t("badges.fromAgentCount", { count: items.length });
	return (
		<Popover>
			<PopoverTrigger
				openOnHover
				render={
					<Button
						type="button"
						variant="outline"
						size="sm"
						className="border-ring/60 bg-card gap-1.5 rounded-md px-2 font-normal"
					/>
				}
			>
				<Bot aria-hidden="true" className="size-4 shrink-0" />
				{label}
			</PopoverTrigger>
			<PopoverContent
				side="top"
				align="start"
				aria-label={label}
				className="max-h-60 w-auto max-w-64 overflow-y-auto"
			>
				<ul className="flex flex-col gap-0.5 text-xs">
					{items.map((item) => (
						<li key={item.id} className="truncate">
							{item.name}
						</li>
					))}
				</ul>
			</PopoverContent>
		</Popover>
	);
};
