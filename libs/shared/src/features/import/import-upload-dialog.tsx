import { type ReactNode, useState } from "react";
import { Button } from "@semoss/ui/button";
import {
	Dialog,
	DialogContent,
	DialogFooter,
	DialogHeader,
	DialogTitle,
} from "@semoss/ui/dialog";
import { FileDropzone } from "@semoss/ui/file-dropzone";

export interface ImportUploadDialogProps {
	/** Whether the dialog is open. */
	open: boolean;
	/** Called to open or close it. */
	onOpenChange: (open: boolean) => void;
	/** Uploads the chosen file. */
	onUpload: (file: File) => void;
	/** Disables Upload while the upload runs. */
	loading?: boolean;
	/** Dialog title, such as "Zip File". */
	title: string;
	/** The drop well's main line. */
	dropLabel: ReactNode;
	/** A muted line under it, such as "Supports ZIP files only". */
	dropHint?: ReactNode;
	/** Close button label. */
	closeLabel: string;
	/** Upload button label. */
	uploadLabel: string;
	/** Accepted file extensions; ZIP by default. */
	extensions?: string[];
	/** Prefix for the dialog's test ids (e.g. "function"). */
	testIdPrefix?: string;
}

/** The catalog's upload dialog: one file in a drop well, then Close or Upload. */
export const ImportUploadDialog = ({
	open,
	onOpenChange,
	onUpload,
	loading,
	title,
	dropLabel,
	dropHint,
	closeLabel,
	uploadLabel,
	extensions = [".zip"],
	testIdPrefix,
}: ImportUploadDialogProps) => {
	const [file, setFile] = useState<File | null>(null);
	const testId = (part: string) =>
		testIdPrefix ? `${testIdPrefix}-${part}` : undefined;

	const handleOpenChange = (next: boolean) => {
		if (!next) setFile(null);
		onOpenChange(next);
	};

	return (
		<Dialog open={open} onOpenChange={handleOpenChange}>
			<DialogContent
				aria-describedby={undefined}
				className="sm:max-w-xl"
				data-testid={testId("zip-upload-modal")}
			>
				<DialogHeader>
					<DialogTitle data-testid={testId("zip-upload-title")}>
						{title}
					</DialogTitle>
				</DialogHeader>
				<FileDropzone
					value={file}
					onChange={(value) =>
						setFile(
							Array.isArray(value) ? (value[0] ?? null) : value,
						)
					}
					extensions={extensions}
					description={dropLabel}
					hint={dropHint}
					disabled={loading}
				/>
				<DialogFooter>
					<Button
						type="button"
						variant="ghost"
						onClick={() => handleOpenChange(false)}
						data-testid={testId("upload-close-button")}
					>
						{closeLabel}
					</Button>
					<Button
						type="button"
						disabled={!file || loading}
						onClick={() => file && onUpload(file)}
						data-testid={testId("upload-submit-button")}
					>
						{uploadLabel}
					</Button>
				</DialogFooter>
			</DialogContent>
		</Dialog>
	);
};
