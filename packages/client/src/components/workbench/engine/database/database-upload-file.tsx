import { useEffect, useId, useState } from "react";
import { useTranslation } from "@semoss/i18n";
import type { ColumnInterface } from "@semoss/sdk/react";
import { useSessionInsight } from "@semoss/sdk/react";
import { DataTypeIcon } from "@semoss/shared";
import { Button } from "@semoss/ui/button";
import {
	Dialog,
	DialogContent,
	DialogDescription,
	DialogFooter,
	DialogHeader,
	DialogTitle,
} from "@semoss/ui/dialog";
import {
	Field,
	FieldContent,
	FieldDescription,
	FieldError,
	FieldGroup,
	FieldLabel,
} from "@semoss/ui/field";
import { FileDropzone } from "@semoss/ui/file-dropzone";
import { Input } from "@semoss/ui/input";
import { RadioGroup, RadioGroupItem } from "@semoss/ui/radio-group";
import {
	Select,
	SelectContent,
	SelectItem,
	SelectTrigger,
	SelectValue,
} from "@semoss/ui/select";
import { Spinner } from "@semoss/ui/spinner";
import {
	Table,
	TableBody,
	TableCell,
	TableHead,
	TableHeader,
	TableRow,
} from "@semoss/ui/table";
import { toast } from "@semoss/ui/toast";
import { Muted } from "@semoss/ui/typography";
import { getErrorMessage } from "@semoss/utility/error";
import {
	type DatabaseUploadPreview,
	type DatabaseUploadSheet,
	type DatabaseUploadSource,
	previewDatabaseUploadFile,
	readDatabaseUploadWorkbook,
} from "@/api/database-upload";
import { useEngine } from "@/hooks/useEngine";
import { DatabaseUploadDelimiter } from "./database-upload-delimiter";
import { DatabaseUploadProgress } from "./database-upload-progress";
import { DatabaseUploadSheetRange } from "./database-upload-sheet-range";
import {
	CUSTOM_RANGE,
	type DelimiterChoice,
	getDefaultDelimiterChoice,
	getUploadFileKind,
	resolveDelimiter,
	resolveSheetRange,
	UPLOAD_FILE_EXTENSIONS,
} from "./database-upload-source";
import {
	cleanTableName,
	type DatabaseUploadMode,
	NEW_TABLE_TARGET,
	resolveUploadTarget,
} from "./database-upload-target";
import { useDatabaseUpload } from "./use-database-upload";

/** The preview before a file is read. */
const NO_PREVIEW: DatabaseUploadPreview = { headers: [], types: [], rows: [] };

/** Props for {@link DatabaseUploadFile}. */
export interface DatabaseUploadFileProps {
	/** The database's tables and their columns. */
	structure: {
		table: string;
		columns: ColumnInterface[];
	}[];

	/** The table the dialog starts on, or empty to start on a new table. */
	table: string;

	/** Whether the dialog is open. */
	open: boolean;

	/** Called when the dialog closes, with whether rows were loaded. */
	onClose: (success: boolean) => void;
}

/**
 * Uploads a file into one of the database's tables, or a new one: a CSV, TSV
 * or TXT file split on the delimiter chosen, or a range of an Excel sheet,
 * chosen from the tables found on the sheet or typed in. The rows are
 * previewed first, then created as a new table, appended to a table, or
 * replace a table, while the lines ToDatabase logs show as it works.
 */
export const DatabaseUploadFile = ({
	structure,
	table,
	open,
	onClose,
}: DatabaseUploadFileProps) => {
	const { t } = useTranslation("databaseWorkbench");
	const { engine } = useEngine();
	const insight = useSessionInsight();
	const {
		status: uploadStatus,
		logs: uploadLogs,
		error: uploadError,
		start: startUpload,
		reset: resetUpload,
	} = useDatabaseUpload();

	const targetTableId = useId();
	const appendModeId = useId();
	const replaceModeId = useId();
	const newTableNameId = useId();

	const [step, setStep] = useState<"upload" | "sheet" | "preview" | "load">(
		"upload",
	);

	// Step 1: the file and, for a text file, its delimiter
	const [file, setFile] = useState<File | null>(null);
	const [delimiterChoice, setDelimiterChoice] =
		useState<DelimiterChoice>("comma");
	const [otherDelimiter, setOtherDelimiter] = useState("");
	const [isReadingFile, setIsReadingFile] = useState(false);
	const [filePath, setFilePath] = useState("");

	// Step 2, for an Excel file: the sheet and the range on it
	const [sheets, setSheets] = useState<DatabaseUploadSheet[]>([]);
	const [sheet, setSheet] = useState("");
	const [rangeChoice, setRangeChoice] = useState("");
	const [customRange, setCustomRange] = useState("");

	// Step 3: the preview, how it was read, and the table to load into
	const [preview, setPreview] = useState<DatabaseUploadPreview>(NO_PREVIEW);
	const [source, setSource] = useState<DatabaseUploadSource | null>(null);
	const [target, setTarget] = useState("");
	const [newTableName, setNewTableName] = useState("");
	const [method, setMethod] = useState<"append" | "replace">("append");

	// Step 4: the table being loaded, as the backend names it
	const [loadTarget, setLoadTarget] = useState<{
		table: string;
		mode: DatabaseUploadMode;
	} | null>(null);

	// problems show once a step's button was pressed with something missing
	const [showProblems, setShowProblems] = useState(false);

	const isBusy = isReadingFile || uploadStatus === "RUNNING";
	const uploadFailed = uploadStatus === "ERROR";

	useEffect(() => {
		if (!open) {
			return;
		}

		// start over each time the dialog opens
		setStep("upload");
		setFile(null);
		setDelimiterChoice("comma");
		setOtherDelimiter("");
		setFilePath("");
		setSheets([]);
		setSheet("");
		setRangeChoice("");
		setCustomRange("");
		setPreview(NO_PREVIEW);
		setSource(null);
		setTarget(table || NEW_TABLE_TARGET);
		setNewTableName("");
		setMethod("append");
		setLoadTarget(null);
		setShowProblems(false);
		resetUpload();
	}, [open, table, resetUpload]);

	const resolvedTarget = resolveUploadTarget({
		target,
		newTableName,
		method,
		tables: structure.map((entry) => entry.table),
	});
	const cleanedTableName = cleanTableName(newTableName);
	const fileKind = file ? getUploadFileKind(file.name) : "delimited";
	const delimiter = resolveDelimiter(delimiterChoice, otherDelimiter);
	const resolvedRange = resolveSheetRange(rangeChoice, customRange);

	let fileProblem = "";
	let delimiterProblem = "";
	let sheetProblem = "";
	let rangeProblem = "";
	let targetProblem = "";
	let newTableNameProblem = "";
	if (showProblems) {
		if (!file) {
			fileProblem = t("upload.problems.fileMissing");
		}
		if (fileKind === "delimited" && delimiter === undefined) {
			delimiterProblem = t("upload.problems.delimiterMissing");
		}
		if (!sheet) {
			sheetProblem = t("upload.problems.sheetMissing");
		}
		if (resolvedRange.ok === false) {
			rangeProblem = t(`upload.problems.${resolvedRange.problem}`);
		}
		if (resolvedTarget.ok === false) {
			if (resolvedTarget.problem === "tableMissing") {
				targetProblem = t("upload.problems.tableMissing");
			} else if (resolvedTarget.problem === "nameTaken") {
				newTableNameProblem = t("upload.problems.nameTaken", {
					table: cleanedTableName,
				});
			} else {
				newTableNameProblem = t("upload.problems.nameMissing");
			}
		}
	}

	/** Start a new file on the delimiter its extension suggests. */
	const handleFileChange = (next: File | null) => {
		setFile(next);
		setDelimiterChoice(
			next ? getDefaultDelimiterChoice(next.name) : "comma",
		);
		setOtherDelimiter("");
	};

	/** Choose a sheet, starting on the first table found on it, or on a typed range when none was. */
	const chooseSheet = (workbook: DatabaseUploadSheet[], name: string) => {
		const tables =
			workbook.find((entry) => entry.name === name)?.tables ?? [];
		setSheet(name);
		setRangeChoice(tables[0]?.range ?? CUSTOM_RANGE);
		setCustomRange("");
	};

	/**
	 * Read the first rows of the uploaded file with FileRead, and show them.
	 *
	 * @param location - Where the upload put the file.
	 * @param fileSource - How to read it.
	 */
	const showPreview = async (
		location: string,
		fileSource: DatabaseUploadSource,
	) => {
		const filePreview = await previewDatabaseUploadFile(
			insight,
			location,
			fileSource,
		);
		setPreview(filePreview);
		setSource(fileSource);
		setShowProblems(false);
		setStep("preview");
	};

	/**
	 * Upload the file. A text file is previewed next; for a workbook, its
	 * sheets and the tables found on them are read, to choose from next.
	 */
	const handleReadFile = async () => {
		if (!file || (fileKind === "delimited" && delimiter === undefined)) {
			setShowProblems(true);
			return;
		}

		setIsReadingFile(true);
		try {
			const uploaded = await insight.upload(file);
			const location = uploaded?.[0]?.fileLocation;
			if (!location) {
				toast.add({
					type: "error",
					title: t("upload.toasts.uploadFailed"),
				});
				return;
			}
			setFilePath(location);

			if (fileKind === "excel") {
				const workbook = await readDatabaseUploadWorkbook(
					insight,
					location,
				);
				setSheets(workbook);
				chooseSheet(workbook, workbook[0]?.name ?? "");
				setShowProblems(false);
				setStep("sheet");
			} else if (delimiter !== undefined) {
				await showPreview(location, { kind: "delimited", delimiter });
			}
		} catch (err) {
			toast.add({
				type: "error",
				title: getErrorMessage(
					err,
					t(
						fileKind === "excel"
							? "upload.toasts.workbookFailed"
							: "upload.toasts.previewFailed",
					),
				),
			});
		} finally {
			setIsReadingFile(false);
		}
	};

	/** Preview the rows of the sheet and range chosen. */
	const handleReadSheet = async () => {
		if (!sheet || !resolvedRange.ok) {
			setShowProblems(true);
			return;
		}

		setIsReadingFile(true);
		try {
			await showPreview(filePath, {
				kind: "excel",
				sheet,
				range: resolvedRange.range,
			});
		} catch (err) {
			toast.add({
				type: "error",
				title: getErrorMessage(err, t("upload.toasts.previewFailed")),
			});
		} finally {
			setIsReadingFile(false);
		}
	};

	/** Go back to choosing the file, which is uploaded again on Next. */
	const backToFile = () => {
		setStep("upload");
		setFilePath("");
		setSheets([]);
		setSheet("");
		setPreview(NO_PREVIEW);
		setSource(null);
		setShowProblems(false);
	};

	/**
	 * Load the file into the table chosen, showing what ToDatabase logs until
	 * it finishes. The dialog closes once the rows load, and stays on the log
	 * with the failure when they do not.
	 */
	const handleUploadTableData = async () => {
		if (!resolvedTarget.ok || !source) {
			setShowProblems(true);
			return;
		}

		const { table: loadTable, mode } = resolvedTarget;
		setLoadTarget({ table: loadTable, mode });
		setStep("load");

		const loaded = await startUpload({
			engineId: engine.engine_id,
			table: loadTable,
			filePath,
			source,
			replace: mode === "replace",
		});
		if (loaded) {
			toast.add({
				type: "success",
				title: t(`upload.toasts.${mode}`, { table: loadTable }),
			});
			onClose(true);
		}
	};

	let title = t("upload.titles.upload");
	let description = t("upload.descriptions.upload");
	if (step === "sheet") {
		title = t("upload.titles.sheet");
		description = t("upload.descriptions.sheet");
	} else if (step === "preview") {
		title = t("upload.titles.preview");
		description = t("upload.descriptions.preview");
	} else if (step === "load" && loadTarget) {
		title = t(`upload.titles.${loadTarget.mode}`);
		description = uploadFailed
			? t("upload.descriptions.loadFailed")
			: t("upload.descriptions.loading");
	}

	return (
		<Dialog
			open={open}
			onOpenChange={() => {
				if (isBusy) {
					return;
				}

				onClose(false);
			}}
		>
			<DialogContent className="sm:max-w-3xl" showCloseButton={!isBusy}>
				<DialogHeader>
					<DialogTitle className="text-base leading-6 font-medium">
						{title}
					</DialogTitle>
					<DialogDescription>{description}</DialogDescription>
				</DialogHeader>

				{step === "upload" && (
					<FieldGroup>
						<Field data-invalid={Boolean(fileProblem)}>
							<FieldLabel>{t("upload.fields.file")}</FieldLabel>
							<FileDropzone
								extensions={UPLOAD_FILE_EXTENSIONS}
								multiple={false}
								value={file}
								onChange={(v) => {
									handleFileChange(v as File | null);
								}}
								disabled={isBusy}
							/>
							{fileProblem && (
								<FieldError>{fileProblem}</FieldError>
							)}
						</Field>

						{fileKind === "delimited" ? (
							<DatabaseUploadDelimiter
								choice={delimiterChoice}
								onChoiceChange={setDelimiterChoice}
								other={otherDelimiter}
								onOtherChange={setOtherDelimiter}
								problem={delimiterProblem}
								disabled={isBusy}
							/>
						) : (
							<FieldDescription>
								{t("upload.fields.workbookNext")}
							</FieldDescription>
						)}
					</FieldGroup>
				)}

				{step === "sheet" && (
					<DatabaseUploadSheetRange
						sheets={sheets}
						sheet={sheet}
						onSheetChange={(name) => chooseSheet(sheets, name)}
						rangeChoice={rangeChoice}
						onRangeChoiceChange={setRangeChoice}
						customRange={customRange}
						onCustomRangeChange={setCustomRange}
						sheetProblem={sheetProblem}
						rangeProblem={rangeProblem}
						disabled={isBusy}
					/>
				)}

				{step === "preview" && (
					<div className="space-y-4">
						<Field>
							<FieldLabel className="mb-2 block">
								{t("upload.fields.preview")}
							</FieldLabel>
							<div className="flex h-[40vh] w-full flex-col items-center justify-center overflow-hidden">
								{preview.rows.length === 0 ? (
									<div className="border-border flex w-full flex-1 items-center justify-center rounded-md border">
										<Muted>{t("upload.noData")}</Muted>
									</div>
								) : (
									<div className="border-border w-full flex-1 overflow-auto rounded-md border">
										<Table>
											<TableHeader className="bg-secondary sticky top-0 z-10">
												<TableRow>
													{preview.headers.map(
														(header, headerIdx) => (
															<TableHead
																key={header}
																title={
																	preview
																		.types[
																		headerIdx
																	] ||
																	undefined
																}
															>
																<span className="flex items-center gap-1.5">
																	<DataTypeIcon
																		type={
																			preview
																				.types[
																				headerIdx
																			]
																		}
																		className="text-muted-foreground size-3.5"
																	/>
																	{header}
																</span>
															</TableHead>
														),
													)}
												</TableRow>
											</TableHeader>
											<TableBody>
												{preview.rows.map(
													(row, rowIdx) => (
														<TableRow
															// biome-ignore lint/suspicious/noArrayIndexKey: preview rows have no id and never reorder
															key={`row-${rowIdx}`}
														>
															{row.map(
																(
																	cell,
																	cellIdx,
																) => (
																	<TableCell
																		key={
																			preview
																				.headers[
																				cellIdx
																			]
																		}
																	>
																		{String(
																			cell ??
																				"",
																		)}
																	</TableCell>
																),
															)}
														</TableRow>
													),
												)}
											</TableBody>
										</Table>
									</div>
								)}
							</div>
						</Field>

						<FieldGroup>
							<Field data-invalid={Boolean(targetProblem)}>
								<FieldLabel htmlFor={targetTableId}>
									{t("upload.fields.targetTable")}
								</FieldLabel>
								<Select
									items={[
										{
											value: NEW_TABLE_TARGET,
											label: t(
												"upload.fields.newTableOption",
											),
										},
										...structure.map((entry) => ({
											value: entry.table,
											label: entry.table,
										})),
									]}
									value={target}
									onValueChange={(value) => {
										setTarget(value);
										setNewTableName("");
									}}
									disabled={isBusy}
								>
									<SelectTrigger
										id={targetTableId}
										className="w-full"
										aria-invalid={Boolean(targetProblem)}
									>
										<SelectValue
											placeholder={t(
												"upload.fields.targetPlaceholder",
											)}
										/>
									</SelectTrigger>
									<SelectContent>
										<SelectItem
											value={NEW_TABLE_TARGET}
											className="text-muted-foreground italic"
										>
											{t("upload.fields.newTableOption")}
										</SelectItem>
										{structure.map((entry) => (
											<SelectItem
												key={entry.table}
												value={entry.table}
											>
												{entry.table}
											</SelectItem>
										))}
									</SelectContent>
								</Select>
								{targetProblem && (
									<FieldError>{targetProblem}</FieldError>
								)}
							</Field>

							{target === NEW_TABLE_TARGET && (
								<Field
									data-invalid={Boolean(newTableNameProblem)}
								>
									<FieldLabel htmlFor={newTableNameId}>
										{t("upload.fields.newTableName")}
									</FieldLabel>
									<Input
										id={newTableNameId}
										type="text"
										placeholder={t(
											"upload.fields.newTableNamePlaceholder",
										)}
										value={newTableName}
										onChange={(e) =>
											setNewTableName(e.target.value)
										}
										disabled={isBusy}
										aria-invalid={Boolean(
											newTableNameProblem,
										)}
										data-testid="database-upload--new-table-name"
									/>
									{cleanedTableName &&
										cleanedTableName !==
											newTableName.trim() && (
											<FieldDescription>
												{t("upload.fields.savedAs", {
													table: cleanedTableName,
												})}
											</FieldDescription>
										)}
									{newTableNameProblem && (
										<FieldError>
											{newTableNameProblem}
										</FieldError>
									)}
								</Field>
							)}

							{target && target !== NEW_TABLE_TARGET && (
								<Field>
									<FieldLabel>
										{t("upload.fields.mode")}
									</FieldLabel>
									<RadioGroup
										value={method}
										onValueChange={(value) => {
											if (
												value === "append" ||
												value === "replace"
											) {
												setMethod(value);
											}
										}}
										disabled={isBusy}
										className="gap-2"
									>
										<Field
											orientation="horizontal"
											className="items-center"
										>
											<RadioGroupItem
												id={appendModeId}
												value="append"
											/>
											<FieldLabel
												htmlFor={appendModeId}
												className="font-normal"
											>
												{t("upload.fields.append")}
											</FieldLabel>
										</Field>
										<Field orientation="horizontal">
											<RadioGroupItem
												id={replaceModeId}
												value="replace"
											/>
											<FieldContent>
												<FieldLabel
													htmlFor={replaceModeId}
													className="font-normal"
												>
													{t("upload.fields.replace")}
												</FieldLabel>
												<FieldDescription>
													{t(
														"upload.fields.replaceDescription",
													)}
												</FieldDescription>
											</FieldContent>
										</Field>
									</RadioGroup>
								</Field>
							)}
						</FieldGroup>
					</div>
				)}

				{step === "load" && loadTarget && (
					<DatabaseUploadProgress
						mode={loadTarget.mode}
						table={loadTarget.table}
						logs={uploadLogs}
						failed={uploadFailed}
						error={uploadError}
					/>
				)}

				<DialogFooter>
					{step === "upload" && (
						<>
							<Button
								variant="outline"
								onClick={() => onClose(false)}
								disabled={isBusy}
							>
								{t("common:buttons.cancel")}
							</Button>
							<Button
								onClick={handleReadFile}
								disabled={isBusy}
								data-testid="database-upload--next-btn"
							>
								{isReadingFile ? (
									<Spinner />
								) : (
									t("upload.buttons.next")
								)}
							</Button>
						</>
					)}

					{step === "sheet" && (
						<>
							<Button
								variant="outline"
								onClick={() => onClose(false)}
								disabled={isBusy}
							>
								{t("common:buttons.cancel")}
							</Button>
							<Button
								variant="outline"
								onClick={backToFile}
								disabled={isBusy}
							>
								{t("common:buttons.back")}
							</Button>
							<Button
								onClick={handleReadSheet}
								disabled={isBusy}
								data-testid="database-upload--sheet-next-btn"
							>
								{isReadingFile ? (
									<Spinner />
								) : (
									t("upload.buttons.next")
								)}
							</Button>
						</>
					)}

					{step === "preview" && (
						<>
							<Button
								onClick={() => onClose(false)}
								variant="outline"
								disabled={isBusy}
							>
								{t("common:buttons.cancel")}
							</Button>
							<Button
								variant="outline"
								onClick={() => {
									// a workbook goes back to its sheet and range,
									// keeping the upload; a text file to the file
									if (source?.kind === "excel") {
										setStep("sheet");
										setPreview(NO_PREVIEW);
										setSource(null);
										setShowProblems(false);
									} else {
										backToFile();
									}
								}}
								disabled={isBusy}
							>
								{t("common:buttons.back")}
							</Button>
							<Button
								onClick={handleUploadTableData}
								disabled={isBusy}
								data-testid="database-upload--upload-btn"
							>
								{t("common:buttons.upload")}
							</Button>
						</>
					)}

					{step === "load" && uploadFailed && (
						<>
							<Button
								variant="outline"
								onClick={() => {
									setStep("preview");
									setLoadTarget(null);
									resetUpload();
								}}
							>
								{t("common:buttons.back")}
							</Button>
							<Button onClick={() => onClose(false)}>
								{t("common:buttons.close")}
							</Button>
						</>
					)}
				</DialogFooter>
			</DialogContent>
		</Dialog>
	);
};
