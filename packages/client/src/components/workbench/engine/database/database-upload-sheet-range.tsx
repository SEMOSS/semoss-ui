import { useId } from "react";
import { useTranslation } from "@semoss/i18n";
import {
	Field,
	FieldContent,
	FieldDescription,
	FieldError,
	FieldGroup,
	FieldLabel,
	FieldLegend,
	FieldSet,
} from "@semoss/ui/field";
import { Input } from "@semoss/ui/input";
import { RadioGroup, RadioGroupItem } from "@semoss/ui/radio-group";
import {
	Select,
	SelectContent,
	SelectItem,
	SelectTrigger,
	SelectValue,
} from "@semoss/ui/select";
import type { DatabaseUploadSheet } from "@/api/database-upload";
import { CUSTOM_RANGE, describeTableColumns } from "./database-upload-source";

/** Props for {@link DatabaseUploadSheetRange}. */
export interface DatabaseUploadSheetRangeProps {
	/** The workbook's sheets, in workbook order, with the tables found on each. */
	sheets: DatabaseUploadSheet[];
	/** The sheet chosen. */
	sheet: string;
	/** Called with the sheet chosen. */
	onSheetChange: (sheet: string) => void;
	/** The range chosen: a found table's range, or {@link CUSTOM_RANGE}. */
	rangeChoice: string;
	/** Called with the range chosen. */
	onRangeChoiceChange: (choice: string) => void;
	/** The range typed in, for the custom choice. */
	customRange: string;
	/** Called with the range typed in. */
	onCustomRangeChange: (range: string) => void;
	/** Why no sheet can be read, shown once Next was pressed. Empty when one can. */
	sheetProblem: string;
	/** Why the range cannot be read, shown once Next was pressed. Empty when it can. */
	rangeProblem: string;
	/** Whether the fields are locked, as they are while the preview is read. */
	disabled: boolean;
}

/**
 * The upload's choice of where an Excel file's rows are: a sheet, then a table
 * found on it, named by its range and first columns, or a range typed in, for
 * a sheet whose table was not found or that holds more than its table.
 */
export const DatabaseUploadSheetRange = ({
	sheets,
	sheet,
	onSheetChange,
	rangeChoice,
	onRangeChoiceChange,
	customRange,
	onCustomRangeChange,
	sheetProblem,
	rangeProblem,
	disabled,
}: DatabaseUploadSheetRangeProps) => {
	const { t } = useTranslation("databaseWorkbench");
	const id = useId();
	const sheetId = `${id}-sheet`;
	const rangeLegendId = `${id}-range`;
	const customRangeId = `${id}-custom`;
	const customRangeInputId = `${id}-custom-input`;
	const rangeProblemId = `${id}-range-problem`;
	const tables = sheets.find((entry) => entry.name === sheet)?.tables ?? [];

	return (
		<FieldGroup>
			<Field data-invalid={Boolean(sheetProblem)}>
				<FieldLabel htmlFor={sheetId}>
					{t("upload.fields.sheet")}
				</FieldLabel>
				<Select
					value={sheet}
					onValueChange={onSheetChange}
					disabled={disabled}
				>
					<SelectTrigger
						id={sheetId}
						className="w-full"
						aria-invalid={Boolean(sheetProblem)}
						data-testid="database-upload--sheet"
					>
						<SelectValue
							placeholder={t("upload.fields.sheetPlaceholder")}
						/>
					</SelectTrigger>
					<SelectContent>
						{sheets.map((entry) => (
							<SelectItem key={entry.name} value={entry.name}>
								{entry.name}
							</SelectItem>
						))}
					</SelectContent>
				</Select>
				{sheetProblem && <FieldError>{sheetProblem}</FieldError>}
			</Field>

			{sheet && (
				<FieldSet data-invalid={Boolean(rangeProblem)}>
					<FieldLegend id={rangeLegendId} variant="label">
						{t("upload.fields.range")}
					</FieldLegend>
					{tables.length === 0 && (
						<FieldDescription>
							{t("upload.fields.noTables")}
						</FieldDescription>
					)}
					<RadioGroup
						value={rangeChoice}
						onValueChange={onRangeChoiceChange}
						disabled={disabled}
						aria-labelledby={rangeLegendId}
						className="gap-2"
						data-testid="database-upload--range"
					>
						{tables.map((table) => (
							<Field key={table.range} orientation="horizontal">
								<RadioGroupItem
									id={`${id}-${table.range}`}
									value={table.range}
								/>
								<FieldContent>
									<FieldLabel
										htmlFor={`${id}-${table.range}`}
										className="font-normal"
									>
										{table.range}
									</FieldLabel>
									{table.headers.length > 0 && (
										<FieldDescription>
											{describeTableColumns(
												table.headers,
											)}
										</FieldDescription>
									)}
								</FieldContent>
							</Field>
						))}
						<Field orientation="horizontal">
							<RadioGroupItem
								id={customRangeId}
								value={CUSTOM_RANGE}
							/>
							<FieldContent>
								<FieldLabel
									htmlFor={customRangeId}
									className="font-normal"
								>
									{t("upload.fields.customRange")}
								</FieldLabel>
								<FieldDescription>
									{t("upload.fields.customRangeDescription")}
								</FieldDescription>
							</FieldContent>
						</Field>
					</RadioGroup>
					{rangeChoice === CUSTOM_RANGE && (
						<Input
							id={customRangeInputId}
							type="text"
							value={customRange}
							onChange={(event) =>
								onCustomRangeChange(event.target.value)
							}
							placeholder={t(
								"upload.fields.customRangePlaceholder",
							)}
							autoComplete="off"
							disabled={disabled}
							aria-label={t("upload.fields.customRangeInput")}
							aria-invalid={Boolean(rangeProblem)}
							aria-describedby={
								rangeProblem ? rangeProblemId : undefined
							}
							className="w-48"
							data-testid="database-upload--custom-range"
						/>
					)}
					{rangeProblem && (
						<FieldError id={rangeProblemId}>
							{rangeProblem}
						</FieldError>
					)}
				</FieldSet>
			)}
		</FieldGroup>
	);
};
