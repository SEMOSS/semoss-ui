import { useId } from "react";
import { useTranslation } from "@semoss/i18n";
import {
	Field,
	FieldError,
	FieldLabel,
	Input,
	Select,
	SelectContent,
	SelectItem,
	SelectTrigger,
	SelectValue,
} from "@semoss/ui/next";
import {
	DELIMITER_CHOICES,
	type DelimiterChoice,
	OTHER_DELIMITER,
} from "./database-upload-source";

/** Props for {@link DatabaseUploadDelimiter}. */
export interface DatabaseUploadDelimiterProps {
	/** The delimiter chosen. */
	choice: DelimiterChoice;
	/** Called with the delimiter chosen. */
	onChoiceChange: (choice: DelimiterChoice) => void;
	/** The delimiter typed in, for the Other choice. */
	other: string;
	/** Called with the delimiter typed in. */
	onOtherChange: (other: string) => void;
	/** Why the delimiter cannot be used, shown once Next was pressed. Empty when it can. */
	problem: string;
	/** Whether the field is locked, as it is while the file is read. */
	disabled: boolean;
}

/**
 * The upload's delimiter for a text file: Comma, Tab, Semicolon or Pipe, or
 * Other with the one character typed beside it.
 */
export const DatabaseUploadDelimiter = ({
	choice,
	onChoiceChange,
	other,
	onOtherChange,
	problem,
	disabled,
}: DatabaseUploadDelimiterProps) => {
	const { t } = useTranslation("databaseWorkbench");
	const choiceId = useId();
	const problemId = useId();

	return (
		<Field data-invalid={Boolean(problem)}>
			<FieldLabel htmlFor={choiceId}>
				{t("upload.fields.delimiter")}
			</FieldLabel>
			<div className="flex items-center gap-2">
				<Select
					value={choice}
					onValueChange={(value) => {
						const next = [
							...DELIMITER_CHOICES.map((entry) => entry.id),
							OTHER_DELIMITER,
						].find((id) => id === value);
						if (next) {
							onChoiceChange(next);
						}
					}}
					disabled={disabled}
				>
					<SelectTrigger
						id={choiceId}
						className="w-48"
						data-testid="database-upload--delimiter"
					>
						<SelectValue />
					</SelectTrigger>
					<SelectContent>
						{DELIMITER_CHOICES.map((entry) => (
							<SelectItem key={entry.id} value={entry.id}>
								{t(entry.label)}
							</SelectItem>
						))}
						<SelectItem value={OTHER_DELIMITER}>
							{t("upload.fields.delimiters.other")}
						</SelectItem>
					</SelectContent>
				</Select>
				{choice === OTHER_DELIMITER && (
					<Input
						type="text"
						value={other}
						onChange={(event) => onOtherChange(event.target.value)}
						maxLength={1}
						disabled={disabled}
						aria-label={t("upload.fields.otherDelimiter")}
						aria-invalid={Boolean(problem)}
						aria-describedby={problem ? problemId : undefined}
						className="w-16 text-center"
						data-testid="database-upload--other-delimiter"
					/>
				)}
			</div>
			{problem && <FieldError id={problemId}>{problem}</FieldError>}
		</Field>
	);
};
