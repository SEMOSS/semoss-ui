import { useId } from "react";
import {
	Field,
	FieldDescription,
	FieldError,
	FieldLabel,
	FieldLegend,
	FieldSet,
} from "@semoss/ui/field";
import { type Control, Controller } from "@semoss/ui/form";
import {
	InputGroup,
	InputGroupAddon,
	InputGroupInput,
	InputGroupText,
} from "@semoss/ui/input-group";
import type { AgentFormValues } from "./agent.types";
import {
	AGENT_DELEGATION_LIMITS,
	AGENT_RUN_BUDGET_LIMITS,
	type AgentLimitConfig,
} from "./agent-form-model";
import { useAgentLimitFormat } from "./use-agent-labels";

/** Frames each limit so the limits grid reads as distinct settings. */
export const AGENT_LIMIT_TILE_CLASS_NAME =
	"border-glass-edge bg-glass h-full rounded-2xl border p-4";

interface AgentExecutionLimitsFieldsProps {
	/** React Hook Form control for the shared agent form. */
	control: Control<AgentFormValues>;
}

/**
 * Run budget and subagent delegation limits. Blank fields fall back to the
 * runtime default shown in each placeholder.
 */
export const AgentExecutionLimitsFields = ({
	control,
}: AgentExecutionLimitsFieldsProps) => {
	const idPrefix = useId();
	const { t, validate, formatDuration } = useAgentLimitFormat();

	const groups: { key: string; limits: AgentLimitConfig[] }[] = [
		{ key: "runBudget", limits: AGENT_RUN_BUDGET_LIMITS },
		{ key: "delegation", limits: AGENT_DELEGATION_LIMITS },
	];

	const renderLimit = (config: AgentLimitConfig) => {
		const inputId = `${idPrefix}-${config.name}`;
		const descriptionId = `${inputId}-description`;
		return (
			<Controller
				key={config.name}
				name={config.name}
				control={control}
				rules={{ validate: (v) => validate(v, config.min) ?? true }}
				render={({ field }) => {
					const error = validate(field.value, config.min);
					const duration =
						config.name === "maxSeconds" && !error
							? formatDuration(field.value)
							: undefined;
					return (
						<Field
							data-invalid={error ? true : undefined}
							className={AGENT_LIMIT_TILE_CLASS_NAME}
						>
							<FieldLabel htmlFor={inputId}>
								{t(`limits.${config.name}.label`)}
							</FieldLabel>
							<InputGroup>
								<InputGroupInput
									id={inputId}
									type="number"
									inputMode="numeric"
									min={config.min}
									step={1}
									placeholder={t(
										"limits.defaultPlaceholder",
										{
											value: config.defaultValue,
										},
									)}
									aria-describedby={descriptionId}
									aria-invalid={error ? true : undefined}
									{...field}
								/>
								<InputGroupAddon align="inline-end">
									<InputGroupText>
										{t(`limits.units.${config.unit}`)}
									</InputGroupText>
								</InputGroupAddon>
							</InputGroup>
							{error ? (
								<FieldError id={descriptionId}>
									{error}
								</FieldError>
							) : (
								<FieldDescription id={descriptionId}>
									{t(`limits.${config.name}.description`)}
									{duration &&
										` ${t("limits.currently", { duration })}`}
								</FieldDescription>
							)}
						</Field>
					);
				}}
			/>
		);
	};

	return (
		<div className="flex flex-col gap-6">
			{groups.map(({ key, limits }) => (
				<FieldSet key={key} className="gap-4">
					<div>
						<FieldLegend variant="label" className="mb-1">
							{t(`limits.${key}.title`)}
						</FieldLegend>
						<FieldDescription>
							{t(`limits.${key}.description`)}
						</FieldDescription>
					</div>
					<div className="grid gap-4 md:grid-cols-3">
						{limits.map(renderLimit)}
					</div>
				</FieldSet>
			))}
		</div>
	);
};
