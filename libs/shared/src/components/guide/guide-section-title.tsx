import type { LucideIcon } from "lucide-react";

/** Props for {@link GuideSectionTitle}. */
interface GuideSectionTitleProps {
	/** The section's icon, in a tinted tile */
	icon: LucideIcon;
	/** The section's title */
	title: string;
	/** The section in a few words, under its title */
	summary: string;
}

/**
 * What a guide's section shows while it is closed: its icon, title and summary.
 * It is made of spans, so it can sit inside the accordion's trigger.
 */
export const GuideSectionTitle = ({
	icon: Icon,
	title,
	summary,
}: GuideSectionTitleProps) => (
	<span className="flex items-start gap-3">
		<span className="bg-info/10 text-info flex size-8 shrink-0 items-center justify-center rounded-md">
			<Icon className="size-4" aria-hidden />
		</span>
		<span className="flex flex-col gap-0.5">
			<span>{title}</span>
			<span className="text-muted-foreground text-xs font-normal">
				{summary}
			</span>
		</span>
	</span>
);
