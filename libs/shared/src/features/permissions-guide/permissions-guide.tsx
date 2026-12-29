import {
	CalendarClock,
	Crown,
	Eye,
	KeyRound,
	type LucideIcon,
	Pencil,
	UsersRound,
	Waypoints,
} from "lucide-react";
import {
	Accordion,
	AccordionContent,
	AccordionItem,
	AccordionTrigger,
} from "@semoss/ui/accordion";
import { cn } from "@semoss/ui/utils";
import { GuideEntries } from "../../components/guide/guide-entries";
import { GuidePoints } from "../../components/guide/guide-points";
import { GuideSectionTitle } from "../../components/guide/guide-section-title";
import {
	ACCESS_END_POINTS,
	ACCESS_SOURCE_POINTS,
	DELEGATED_PERMISSION_POINTS,
	PERMISSION_LEVEL_ENTRIES,
	PERMISSIONS_GUIDE_SECTION_SUMMARIES,
	PERMISSIONS_GUIDE_SECTION_TITLES,
	PERMISSIONS_GUIDE_SECTIONS,
	type PermissionsGuideSection,
} from "./permissions-guide-content";

/** Each section's icon, beside its title */
const SECTION_ICONS: Readonly<Record<PermissionsGuideSection, LucideIcon>> = {
	levels: KeyRound,
	sources: UsersRound,
	delegated: Waypoints,
	ending: CalendarClock,
};

/** The icons of Read-Only, Editor and Author, in the order of PERMISSION_LEVEL_ENTRIES */
const LEVEL_ICONS: readonly LucideIcon[] = [Eye, Pencil, Crown];

/** The points of each section that is a list of them */
const SECTION_POINTS: Readonly<
	Record<Exclude<PermissionsGuideSection, "levels">, readonly string[]>
> = {
	sources: ACCESS_SOURCE_POINTS,
	delegated: DELEGATED_PERMISSION_POINTS,
	ending: ACCESS_END_POINTS,
};

/** Props for {@link PermissionsGuide}. */
interface PermissionsGuideProps {
	/** Classes for the guide */
	className?: string;
}

/**
 * How Permissions Work: what each permission allows, where a person's access
 * comes from, what apps, agents and engines can be given, and when access ends,
 * the same for every engine and project. Each section opens on its own, with
 * its icon and a summary, and the first starts open.
 */
export const PermissionsGuide = ({ className }: PermissionsGuideProps) => (
	<Accordion
		multiple
		defaultValue={[PERMISSIONS_GUIDE_SECTIONS[0]]}
		className={cn("max-w-prose", className)}
	>
		{PERMISSIONS_GUIDE_SECTIONS.map((value, index) => (
			<AccordionItem key={value} value={value}>
				{/* the first section sits close under the heading above it */}
				<AccordionTrigger
					className={cn("items-center", index === 0 && "pt-2")}
				>
					<GuideSectionTitle
						icon={SECTION_ICONS[value]}
						title={PERMISSIONS_GUIDE_SECTION_TITLES[value]}
						summary={PERMISSIONS_GUIDE_SECTION_SUMMARIES[value]}
					/>
				</AccordionTrigger>
				<AccordionContent>
					{value === "levels" ? (
						<GuideEntries
							entries={PERMISSION_LEVEL_ENTRIES}
							icons={LEVEL_ICONS}
						/>
					) : (
						<GuidePoints points={SECTION_POINTS[value]} />
					)}
				</AccordionContent>
			</AccordionItem>
		))}
	</Accordion>
);
