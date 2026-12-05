import { InfoIcon } from "lucide-react";
import { useTranslation } from "@semoss/i18n";
import { TooltipIconButton } from "./toolbox-tooltip-icon-button";

/** Props for {@link SectionInfoTooltip}. */
interface SectionInfoTooltipProps {
	/** The name of what it explains, such as a section's title. */
	label: string;
	/** The explanation. */
	children: string;
}

/**
 * An info button beside a heading that explains the section in a tooltip, so
 * the section itself carries no paragraph of copy. Focusable, so the
 * explanation is there for keyboard users too.
 */
export const SectionInfoTooltip = ({
	label,
	children,
}: SectionInfoTooltipProps) => {
	const { t } = useTranslation("chatTools");
	return (
		<TooltipIconButton
			label={t("sections.about", { section: label })}
			tooltip={children}
			icon={
				<InfoIcon
					aria-hidden="true"
					className="text-muted-foreground size-4"
				/>
			}
		/>
	);
};
