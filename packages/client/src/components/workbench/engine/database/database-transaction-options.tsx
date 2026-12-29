import { useId } from "react";
import { useTranslation } from "@semoss/i18n";
import {
	Field,
	FieldContent,
	FieldDescription,
	FieldError,
	FieldLabel,
	FieldLegend,
	FieldSet,
} from "@semoss/ui/field";
import { FormField, useFormContext } from "@semoss/ui/form";
import { Input } from "@semoss/ui/input";
import { RadioGroup, RadioGroupItem } from "@semoss/ui/radio-group";
import type { DatabaseRunOptionsInput } from "./database-run-options";

/** The two ways a SQL script can commit, with the databaseWorkbench keys that name and explain each. */
const COMMIT_MODES = [
	{
		value: "EACH",
		label: "query.options.commit.each",
		description: "query.options.commit.eachDescription",
	},
	{
		value: "ONE",
		label: "query.options.commit.one",
		description: "query.options.commit.oneDescription",
	},
] as const;

/**
 * A SQL query panel's commit choice in its run options: Each Statement or One
 * Transaction, and in one transaction a timeout for the whole script. Renders
 * inside the run options form, whose fields it edits. Its problems are
 * databaseWorkbench keys, which it translates.
 */
export const DatabaseTransactionOptions = () => {
	const { t } = useTranslation("databaseWorkbench");
	const { control, watch } = useFormContext<DatabaseRunOptionsInput>();
	const isOneTransaction = watch("isOneTransaction");
	const id = useId();
	const commitLabelId = `${id}-commit`;
	const timeoutId = `${id}-timeout`;
	const timeoutErrorId = `${id}-timeout-error`;

	return (
		<>
			<FormField
				control={control}
				name="isOneTransaction"
				render={({ field }) => (
					<FieldSet>
						<FieldLegend id={commitLabelId} variant="label">
							{t("query.options.commit.label")}
						</FieldLegend>
						<RadioGroup
							value={field.value ? "ONE" : "EACH"}
							onValueChange={(value) =>
								field.onChange(value === "ONE")
							}
							aria-labelledby={commitLabelId}
							className="gap-2"
							data-testid="query-commit-mode"
						>
							{COMMIT_MODES.map((mode) => (
								<Field
									key={mode.value}
									orientation="horizontal"
								>
									<RadioGroupItem
										id={`${id}-${mode.value}`}
										value={mode.value}
									/>
									<FieldContent>
										<FieldLabel
											htmlFor={`${id}-${mode.value}`}
											className="font-normal"
										>
											{t(mode.label)}
										</FieldLabel>
										<FieldDescription>
											{t(mode.description)}
										</FieldDescription>
									</FieldContent>
								</Field>
							))}
						</RadioGroup>
					</FieldSet>
				)}
			/>
			{isOneTransaction && (
				<FormField
					control={control}
					name="timeout"
					render={({ field, fieldState }) => (
						<Field data-invalid={!!fieldState.error}>
							<FieldLabel htmlFor={timeoutId}>
								{t("query.options.timeout.label")}
							</FieldLabel>
							<Input
								{...field}
								id={timeoutId}
								placeholder={t(
									"query.options.timeout.placeholder",
								)}
								inputMode="numeric"
								autoComplete="off"
								aria-invalid={!!fieldState.error}
								aria-describedby={
									fieldState.error
										? timeoutErrorId
										: undefined
								}
								className="w-40"
								data-testid="query-transaction-timeout-input"
							/>
							<FieldError id={timeoutErrorId}>
								{fieldState.error?.message
									? t(fieldState.error.message)
									: undefined}
							</FieldError>
						</Field>
					)}
				/>
			)}
		</>
	);
};
