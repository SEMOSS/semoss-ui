import { MessageSquareText } from "lucide-react";
import { useState } from "react";
import { useTranslation } from "@semoss/i18n";
import { type Control, Controller } from "@semoss/ui/form";
import { PromptSelector } from "../../components/prompts/prompt-selector";
import type { AgentFormValues, AgentLinks } from "./agent.types";
import {
	AgentAttachmentSection,
	EMBEDDED_SELECTOR_CLASS_NAME,
} from "./agent-attachment-section";

/** Props for the `AgentPromptsField` component. */
export interface AgentPromptsFieldProps {
	/** React Hook Form control for the shared agent form. */
	control: Control<AgentFormValues>;
	/** Titles for the prompts attached on load, keyed by prompt id. */
	initialTitles?: Record<string, string>;
	/** Link for each attached prompt. */
	getPromptUrl?: AgentLinks["getPromptUrl"];
}

/**
 * Lists an agent's prompts, with a catalog picker dialog. The form stores
 * prompt ids only, so titles are tracked here from the initial load and
 * from whatever the picker reports.
 */
export const AgentPromptsField = ({
	control,
	initialTitles,
	getPromptUrl,
}: AgentPromptsFieldProps) => {
	const { t } = useTranslation("agent");
	const [titles, setTitles] = useState<Record<string, string>>(
		initialTitles ?? {},
	);
	const [draftTitles, setDraftTitles] = useState<Record<string, string>>({});

	return (
		<Controller
			name="prompts"
			control={control}
			render={({ field }) => {
				const values: string[] = field.value ?? [];
				return (
					<AgentAttachmentSection
						title={t("sections.prompts.title")}
						description={t("sections.prompts.description")}
						emptyLabel={t("empty.prompts")}
						emptyDescription={t("emptyHint.prompts")}
						emptyIcon={<MessageSquareText />}
						addLabel={t("form.prompts.add")}
						items={values.map((id) => ({
							id,
							title: titles[id] ?? id,
							icon: MessageSquareText,
							href: getPromptUrl?.(id),
						}))}
						onRemove={(id) =>
							field.onChange(values.filter((v) => v !== id))
						}
						pickerDescription={t("form.prompts.description")}
						value={values}
						onApply={(next) => {
							setTitles((prev) => ({
								...prev,
								...draftTitles,
							}));
							field.onChange(next);
						}}
					>
						{(draft, setDraft) => (
							<PromptSelector
								presentation="list"
								autoFocus
								values={draft}
								onChange={(next, nextTitles) => {
									setDraft(next);
									setDraftTitles((prev) => ({
										...prev,
										...nextTitles,
									}));
								}}
								className={EMBEDDED_SELECTOR_CLASS_NAME}
								getPlatformUrl={
									getPromptUrl
										? (prompt) =>
												getPromptUrl(prompt.id) ?? ""
										: undefined
								}
							/>
						)}
					</AgentAttachmentSection>
				);
			}}
		/>
	);
};
