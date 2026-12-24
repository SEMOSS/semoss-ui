import { useId } from "react";
import { useTranslation } from "@semoss/i18n";
import {
	Field,
	FieldContent,
	FieldDescription,
	FieldLabel,
	FieldTitle,
} from "@semoss/ui/field";
import { RadioGroup, RadioGroupItem } from "@semoss/ui/radio-group";

/** Where a new agent runs: built here, or connected from elsewhere. */
export type AgentSource = "build" | "connect";

const SOURCES: AgentSource[] = ["build", "connect"];

/** Props for {@link AgentSourceChoice}. */
interface AgentSourceChoiceProps {
	/** The choice. */
	value: AgentSource;
	/** Called with the choice when it changes. */
	onChange: (value: AgentSource) => void;
}

/** The first choice of New Agent: build an agent here, or connect one. */
export const AgentSourceChoice = ({
	value,
	onChange,
}: AgentSourceChoiceProps) => {
	const { t } = useTranslation("agent");
	const id = useId();
	return (
		<RadioGroup
			aria-label={t("external.choice.label")}
			value={value}
			onValueChange={(next) => onChange(next as AgentSource)}
			className="sm:grid-cols-2"
		>
			{SOURCES.map((source) => (
				<FieldLabel
					key={source}
					htmlFor={`${id}-${source}`}
					className="cursor-pointer"
					data-testid={`agent-source-${source}`}
				>
					<Field orientation="horizontal">
						<FieldContent>
							<FieldTitle>
								{t(`external.choice.${source}`)}
							</FieldTitle>
							<FieldDescription>
								{t(`external.choice.${source}Hint`)}
							</FieldDescription>
						</FieldContent>
						<RadioGroupItem value={source} id={`${id}-${source}`} />
					</Field>
				</FieldLabel>
			))}
		</RadioGroup>
	);
};
