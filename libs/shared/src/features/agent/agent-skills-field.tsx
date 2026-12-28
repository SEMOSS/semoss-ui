import { Sparkles } from "lucide-react";
import { useTranslation } from "@semoss/i18n";
import { type Control, Controller } from "@semoss/ui/form";
import { SkillSelector } from "../../components/skills/skill-selector";
import type { SkillConfig } from "../../types";
import type { AgentFormValues, AgentLinks } from "./agent.types";
import {
	AgentAttachmentSection,
	EMBEDDED_SELECTOR_CLASS_NAME,
} from "./agent-attachment-section";

/** `GetWorkspace` returns each attached skill's frontmatter description. */
type AttachedSkill = SkillConfig & { description?: string };

/** Props for the `AgentSkillsField` component. */
export interface AgentSkillsFieldProps {
	/** React Hook Form control for the shared agent form. */
	control: Control<AgentFormValues>;
	/** Link for each attached skill. */
	getSkillUrl?: AgentLinks["getSkillUrl"];
	/** Lists SYSTEM-tagged skills in the picker. */
	showSystemSkills?: boolean;
}

/** Lists an agent's skills, with a catalog picker dialog. */
export const AgentSkillsField = ({
	control,
	getSkillUrl,
	showSystemSkills = true,
}: AgentSkillsFieldProps) => {
	const { t } = useTranslation("agent");

	return (
		<Controller
			name="skills"
			control={control}
			render={({ field }) => {
				const values: AttachedSkill[] = field.value ?? [];
				return (
					<AgentAttachmentSection
						title={t("sections.skills.title")}
						description={t("sections.skills.description")}
						emptyLabel={t("empty.skills")}
						emptyDescription={t("emptyHint.skills")}
						emptyIcon={<Sparkles />}
						addLabel={t("form.skills.add")}
						items={values.map((s) => ({
							id: s.id,
							projectId: s.id,
							title: s.name,
							description: s.description,
							href: getSkillUrl?.(s.id),
						}))}
						onRemove={(id) =>
							field.onChange(values.filter((s) => s.id !== id))
						}
						pickerDescription={t("form.skills.description")}
						value={values}
						onApply={field.onChange}
					>
						{(draft, setDraft) => (
							<SkillSelector
								presentation="list"
								values={draft}
								onChange={setDraft}
								className={EMBEDDED_SELECTOR_CLASS_NAME}
								showSystemSkills={showSystemSkills}
								getPlatformUrl={getSkillUrl}
								autoFocus
							/>
						)}
					</AgentAttachmentSection>
				);
			}}
		/>
	);
};
