import { X } from "lucide-react";
import { Button } from "@semoss/ui/button";
import { FileDropzone } from "@semoss/ui/file-dropzone";

/** One file slot of a pair: its label, accepted extensions, and whether the row needs it. */
export interface DatabasePairedFileColumn {
	key: string;
	label: string;
	extensions?: string[];
	required?: boolean;
}

/** A row of the pair list, keyed by column key; `null` while that slot is empty. */
export type DatabasePairedFileRow = Record<string, File | null>;

interface DatabasePairedFileUploadProps {
	columns: DatabasePairedFileColumn[];
	/** Called with the filled rows only; the trailing empty row is never emitted. */
	onChange: (rows: DatabasePairedFileRow[]) => void;
	value: DatabasePairedFileRow[];
}

const emptyRow = (columns: DatabasePairedFileColumn[]): DatabasePairedFileRow =>
	Object.fromEntries(columns.map((column) => [column.key, null]));

const isRowEmpty = (row: DatabasePairedFileRow) =>
	Object.values(row).every((file) => file === null);

/**
 * Pairs of files (a data file and its optional prop file) as rows of `FileDropzone`s. A spare
 * empty row always trails the list so another pair can be added; it is presentational and is
 * stripped before `onChange`.
 */
export const DatabasePairedFileUpload = ({
	columns,
	onChange,
	value,
}: DatabasePairedFileUploadProps) => {
	const rows = [...value, emptyRow(columns)];
	const trailingIndex = rows.length - 1;
	const gridTemplateColumns = `repeat(${columns.length}, minmax(0, 1fr)) 2rem`;

	const emit = (next: DatabasePairedFileRow[]) => {
		const filled = [...next];
		while (filled.length > 0 && isRowEmpty(filled[filled.length - 1])) {
			filled.pop();
		}
		onChange(filled);
	};

	const setFile = (rowIndex: number, key: string, file: File | null) => {
		const next = value.map((row) => ({ ...row }));
		if (rowIndex < next.length) {
			next[rowIndex][key] = file;
			if (isRowEmpty(next[rowIndex])) {
				next.splice(rowIndex, 1);
			}
		} else if (file) {
			next.push({ ...emptyRow(columns), [key]: file });
		}
		emit(next);
	};

	return (
		<div className="flex flex-col gap-2">
			<div className="grid gap-2" style={{ gridTemplateColumns }}>
				{columns.map((column) => (
					<span
						key={column.key}
						className="text-foreground px-1 text-xs font-medium"
					>
						{column.label}
						{column.required && (
							<span className="text-destructive ms-0.5">*</span>
						)}
					</span>
				))}
				<span />
			</div>

			{rows.map((row, rowIndex) => (
				<div
					// biome-ignore lint/suspicious/noArrayIndexKey: rows have no stable id and removal is index-based
					key={rowIndex}
					className="grid items-start gap-2"
					style={{ gridTemplateColumns }}
				>
					{columns.map((column) => (
						<FileDropzone
							key={column.key}
							value={row[column.key]}
							extensions={column.extensions}
							description={column.label}
							hint={
								column.extensions
									? `Supports ${column.extensions.join(", ")}`
									: "All file types supported"
							}
							onChange={(file) =>
								setFile(
									rowIndex,
									column.key,
									Array.isArray(file)
										? (file[0] ?? null)
										: file,
								)
							}
						/>
					))}
					<Button
						type="button"
						variant="ghost"
						size="icon-sm"
						aria-label="Remove pair"
						className={
							rowIndex === trailingIndex ? "invisible" : ""
						}
						onClick={() =>
							emit(value.filter((_, index) => index !== rowIndex))
						}
					>
						<X />
					</Button>
				</div>
			))}
		</div>
	);
};
