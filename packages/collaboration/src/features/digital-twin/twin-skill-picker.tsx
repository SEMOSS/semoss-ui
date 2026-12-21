import { Sparkles } from "lucide-react";
import { useTranslation } from "@semoss/i18n";
import { CapabilityPicker } from "@/features/agents/components/capability-picker";
import { CapabilitySection } from "@/features/agents/components/capability-section";
import type { CatalogSkill } from "@/features/routines/custom-routine-schema";
import { TwinSkillCreate } from "./twin-skill-create";
import { TwinSkillView } from "./twin-skill-view";

interface TwinSkillPickerProps {
	catalog: CatalogSkill[];
	value: string[];
	onChange: (skillIds: string[]) => void;
	onSkillCreated: (skill: CatalogSkill) => void;
	disabled: boolean;
	/** Only private twin chats use the Collaboration skill limit. */
	privateChatLimit?: number;
}

/** Choose reusable instructions for a personal Digital Twin or a shared persona. */
export function TwinSkillPicker({
	catalog,
	value,
	onChange,
	onSkillCreated,
	disabled,
	privateChatLimit,
}: TwinSkillPickerProps) {
	const { t } = useTranslation("twinStudio");
	const byId = new Map(catalog.map((skill) => [skill.id, skill]));
	// Keep a removable row for a project that disappeared from the owner's catalog.
	const attached = value.map((id) => ({
		id,
		name: byId.get(id)?.name ?? t("skills.unavailable"),
		type: "PROJECT" as const,
	}));
	return (
		<CapabilitySection
			title={t("skills.title")}
			description={
				privateChatLimit
					? t("skills.description", { limit: privateChatLimit })
					: t("skills.personaDescription")
			}
			emptyText={t("skills.empty")}
			icon={Sparkles}
			items={attached}
			disabled={disabled}
			actions={
				<TwinSkillCreate
					disabled={
						disabled ||
						(privateChatLimit !== undefined &&
							value.length >= privateChatLimit)
					}
					onCreated={(skill) => {
						onSkillCreated(skill);
						onChange([...value, skill.id]);
					}}
				/>
			}
			itemAction={(skill) =>
				byId.has(skill.id) && <TwinSkillView skill={skill} />
			}
			onRemove={(id) =>
				onChange(value.filter((current) => current !== id))
			}
		>
			<CapabilityPicker
				kind="SKILL"
				disabled={disabled}
				values={attached}
				onChange={(values) => onChange(values.map((item) => item.id))}
				skills={{
					options: Array.from(byId.values(), (skill) => ({
						name: skill.name,
						value: skill.id,
						detail: skill.description,
					})),
					isLoading: false,
					error: null,
					limit: privateChatLimit,
				}}
			/>
		</CapabilitySection>
	);
}
