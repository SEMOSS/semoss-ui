import {
	AlertCircle,
	CheckCircle2,
	ChevronDown,
	ChevronUp,
	Download,
	Plus,
	Search,
	Trash2,
	Upload,
	X,
} from "lucide-react";
import { useEffect, useRef, useState } from "react";
import { Controller, useForm } from "react-hook-form";
import { usePixel, useSessionInsight } from "@semoss/sdk/react";
import { Button } from "@semoss/ui/button";
import { Checkbox } from "@semoss/ui/checkbox";
import { Dialog, DialogContent, DialogTitle } from "@semoss/ui/dialog";
import { Input } from "@semoss/ui/input";
import { Progress } from "@semoss/ui/progress";
import { Spinner } from "@semoss/ui/spinner";
import {
	Table,
	TableBody,
	TableCell,
	TableFooter,
	TableHead,
	TableHeader,
	TableRow,
} from "@semoss/ui/table";
import { toast } from "@semoss/ui/toast";
import { H4, P } from "@semoss/ui/typography";
import { isRecord } from "@semoss/utility/object";

interface FileTableProps {
	/**
	 * Id of the vector engine
	 */
	id: string;

	/**
	 * When true, the table is view-only: upload/embed and delete controls are
	 * hidden. Download, search, and listing remain available. Defaults to false.
	 */
	readOnly?: boolean;
}

type FileUploadForm = {
	PROJECT_UPLOAD: File[];
};

interface FileExplorerProps {
	fileName: string;
	fileSize: number;
	lastModified: string;
}

interface EmbeddingFileResult {
	fileName: string;
	status: "SUCCESS" | "FAILED";
	insertedRecords: number;
	failedRecords: number;
	totalRecords: number;
	error?: {
		errorMessage: string;
		techErrorMessage: string;
	};
}

type PixelReturnLike = {
	output?: string | unknown;
	operationType?: string[];
	/** A list whose first entry's output holds the embedding results, when the backend sends them */
	additionalOutput?: unknown;
};

/**
 * FileTable component manages files within a Vector Database.
 * Supports file upload, embedding, deletion, download, search, and pagination.
 * Files are embedded into the vector database for semantic search capabilities.
 */
export const FileTable = (props: FileTableProps) => {
	const NUM_RESULTS_PER_PAGE = 5;

	const [open, setOpen] = useState<boolean>(false);
	const [deleteFileModal, setDeleteFileModal] = useState<boolean>(false);
	const [fileToDelete, setFileToDelete] = useState<FileExplorerProps | null>(
		null,
	);
	const [deleteFilesModal, setDeleteFilesModal] = useState<boolean>(false);
	// kept while the question closes, when the selection is already dropped
	const [filesToDelete, setFilesToDelete] = useState<FileExplorerProps[]>([]);
	const [isLoading, setIsLoading] = useState<boolean>(false);
	const [selectedFiles, setSelectedFiles] = useState<FileExplorerProps[]>([]);
	const [filePage, setFilePage] = useState<number>(1);
	const [filteredFileCount, setFilteredFileCount] = useState<number>(0);
	const fileSearchRef = useRef<HTMLInputElement>(null);
	const fileInputRef = useRef<HTMLInputElement>(null);
	const didMount = useRef<boolean>(false);
	const {
		run: runPixel,
		upload: sessionUpload,
		download,
	} = useSessionInsight();
	const [exportLoading, setExportLoading] = useState(false);

	// newly added state
	const [embeddingResults, setEmbeddingResults] = useState<
		EmbeddingFileResult[]
	>([]);
	const [showEmbeddingResults, setShowEmbeddingResults] =
		useState<boolean>(false);
	const [isEmbeddingResultsCollapsed, setIsEmbeddingResultsCollapsed] =
		useState<boolean>(false);
	const [expandedErrors, setExpandedErrors] = useState<Set<string>>(
		new Set(),
	);
	const [uploadedFileSizes, setUploadedFileSizes] = useState<
		Record<string, number>
	>({});
	const [uploadProgress, setUploadProgress] = useState<number>(0);

	const [order, setOrder] = useState<"asc" | "desc">("asc");
	const [orderBy, setOrderBy] = useState<string>("name");
	const headCell = [
		{
			id: "name",
			numeric: false,
			disablePadding: true,
			label: "Name",
		},
		{
			id: "date",
			numeric: true,
			disablePadding: false,
			label: "Date Uploaded",
		},
		{
			id: "size",
			numeric: true,
			disablePadding: false,
			label: "Size",
		},
	];

	const { id, readOnly = false } = props;

	/**
	 * Helper function to format file names for Pixel query syntax.
	 * Converts array of files into comma-separated quoted strings.
	 * Example: ['file1.pdf', 'file2.txt'] -> '"file1.pdf", "file2.txt"'
	 */
	const buildFileArrayString = (files: FileExplorerProps[]): string => {
		return files
			.map((file, index) =>
				index + 1 === files.length
					? `"${file.fileName}"`
					: `"${file.fileName}", `,
			)
			.join("");
	};

	/**
	 * Format raw byte count into a human-readable size string.
	 * Supports B, KB, MB, GB, TB.
	 */
	const formatFileSize = (bytes: number): string => {
		if (bytes < 1024) return `${bytes} B`;
		if (bytes < 1024 * 1024) return `${(bytes / 1024).toFixed(1)} KB`;
		if (bytes < 1024 * 1024 * 1024)
			return `${(bytes / (1024 * 1024)).toFixed(1)} MB`;
		if (bytes < 1024 * 1024 * 1024 * 1024)
			return `${(bytes / (1024 * 1024 * 1024)).toFixed(1)} GB`;
		return `${(bytes / (1024 * 1024 * 1024 * 1024)).toFixed(1)} TB`;
	};

	const { control, watch, setValue, handleSubmit } = useForm<{
		FILES: FileExplorerProps[];
		PROJECT_UPLOAD: File[];
		SEARCH_FILTER: string;
	}>({
		defaultValues: {
			FILES: [],
			SEARCH_FILTER: "",
			PROJECT_UPLOAD: [],
		},
	});

	const searchFilter = watch("SEARCH_FILTER");
	const verifiedFiles = watch("FILES");

	// Fetch all files from the vector database
	const getFileDetails = usePixel<FileExplorerProps[]>(`
        ListDocumentsInVectorDatabase(engine="${id}")
    `);

	/**
	 * Effect to filter and sort files based on search term.
	 * Runs whenever files are fetched or search filter changes.
	 * Focuses search input after rendering for better UX.
	 */
	useEffect(() => {
		if (getFileDetails.status !== "SUCCESS" || !getFileDetails.data) {
			return;
		}

		const filteredFiles = getFileDetails.data.filter((file) =>
			file.fileName.toLowerCase().includes(searchFilter.toLowerCase()),
		);

		filteredFiles.sort(
			(a, b) =>
				new Date(a.lastModified).getTime() -
				new Date(b.lastModified).getTime(),
		);

		setValue("FILES", filteredFiles);

		// Track initial mount to prevent unnecessary state updates
		if (!didMount.current) {
			didMount.current = true;
		}

		// Update pagination based on filtered results
		setFilteredFileCount(filteredFiles.length);
		fileSearchRef.current?.focus();
	}, [getFileDetails.status, getFileDetails.data, searchFilter, setValue]);

	/**
	 * Simulates incremental progress on the upload progress bar while isLoading
	 * is active. Advances in random steps up to 90%, then resets when done.
	 */
	useEffect(() => {
		if (!isLoading) {
			setUploadProgress(0);
			return;
		}
		setUploadProgress(10);
		const interval = setInterval(() => {
			setUploadProgress((prev) => {
				if (prev >= 90) {
					clearInterval(interval);
					return 90;
				}
				return Math.min(90, prev + Math.random() * 12);
			});
		}, 500);
		return () => clearInterval(interval);
	}, [isLoading]);

	const handleDragOver = (e: React.DragEvent<HTMLElement>) => {
		e.preventDefault();
		e.stopPropagation();
	};

	/**
	 * Handle drag and drop file upload.
	 * Validates file types to ensure only supported formats are accepted.
	 * Supported formats: PDF, CSV, TXT, MD, DOC/X, PPT/X, JSON, XML, EML, MSG
	 */
	const handleDrop = (e: React.DragEvent<HTMLElement>) => {
		e.preventDefault();
		e.stopPropagation();
		if (isLoading) return;
		const droppedFiles = Array.from(e.dataTransfer.files);
		const validFiles = droppedFiles.filter((file) => {
			const extension = `.${file.name.split(".").pop()?.toLowerCase()}`;
			return [
				".pdf",
				".csv",
				".txt",
				".md",
				".doc",
				".ppt",
				".docx",
				".pptx",
				".json",
				".xml",
				".eml",
				".msg",
			].includes(extension);
		});
		setValue("PROJECT_UPLOAD", validFiles);
	};

	const handleFileChange = (e: React.ChangeEvent<HTMLInputElement>) => {
		if (isLoading) return;
		if (e.target.files) {
			setValue("PROJECT_UPLOAD", Array.from(e.target.files));
		}
	};

	// newly added helpers
	const normalizePixelReturn = async (
		query: string,
	): Promise<PixelReturnLike> => {
		try {
			const response = await runPixel(query);
			return response?.pixelReturn?.[0] ?? {};
		} catch (queryError: unknown) {
			const error = queryError as Record<string, unknown>;
			const pixelReturn = error?.pixelReturn;

			if (
				Array.isArray(pixelReturn) &&
				pixelReturn.length > 0 &&
				pixelReturn[0]
			) {
				return pixelReturn[0] as PixelReturnLike;
			}

			if (
				error?.additionalOutput !== undefined ||
				error?.output !== undefined ||
				error?.operationType !== undefined
			) {
				return error as PixelReturnLike;
			}

			throw queryError;
		}
	};

	// An open question would ask about a selection that is gone.
	const dropSelection = () => {
		setSelectedFiles([]);
		setDeleteFileModal(false);
		setDeleteFilesModal(false);
	};

	const refreshFilesSafely = () => {
		setTimeout(() => {
			dropSelection();
			getFileDetails.refresh();
		}, 50);
	};

	const runEmbeddingQuery = async (filePaths: string[]) => {
		return normalizePixelReturn(`
      CreateEmbeddingsFromDocuments(
        engine="${id}",
        filePaths=[${filePaths.map((path) => `"${path}"`).join(", ")}]
      )
    `);
	};

	const getEmbeddingResults = (pixelReturn: PixelReturnLike) => {
		const { additionalOutput } = pixelReturn;
		const first: unknown = Array.isArray(additionalOutput)
			? additionalOutput[0]
			: undefined;
		const results = isRecord(first) ? first.output : undefined;
		return Array.isArray(results)
			? (results as EmbeddingFileResult[])
			: null;
	};

	const showEmbeddingToast = (results: EmbeddingFileResult[]) => {
		const successCount = results.filter(
			(r) => r.status === "SUCCESS",
		).length;
		const failCount = results.length - successCount;

		if (failCount === 0) {
			toast.add({
				type: "success",
				title: `Successfully embedded ${successCount} document(s)`,
			});
		} else if (successCount === 0) {
			toast.add({
				type: "error",
				title: `All ${failCount} document(s) failed to embed — see details below`,
			});
		} else {
			toast.add({
				type: "warning",
				title: `${successCount} embedded successfully, ${failCount} failed — see details below`,
			});
		}
	};

	const applyEmbeddingResults = (results: EmbeddingFileResult[]) => {
		setEmbeddingResults((prev) => [...prev, ...results]);
		setShowEmbeddingResults(true);
		setIsEmbeddingResultsCollapsed(false);
		setExpandedErrors(new Set());
		showEmbeddingToast(results);
	};

	const handleEmbeddingResponse = (
		pixelReturn: PixelReturnLike,
		fallbackSuccessMessage: string,
	) => {
		const results = getEmbeddingResults(pixelReturn);

		if (results) {
			applyEmbeddingResults(results);
			return;
		}

		const { output, operationType } = pixelReturn;
		if (operationType?.indexOf("ERROR") === -1) {
			toast.add({ type: "success", title: fallbackSuccessMessage });
		} else {
			toast.add({ type: "error", title: String(output) });
		}
	};

	const toggleErrorExpand = (fileName: string) => {
		setExpandedErrors((prev) => {
			const next = new Set(prev);
			next.has(fileName) ? next.delete(fileName) : next.add(fileName);
			return next;
		});
	};

	/**
	 * Upload and embed files into the vector database.
	 * Steps: 1) Upload files to server, 2) Create embeddings from uploaded documents
	 * This enables semantic search across the file contents.
	 */
	const embedFile = handleSubmit(async (data: FileUploadForm) => {
		setIsLoading(true);

		// Capture file sizes from the File objects before they are cleared
		const sizeMap: Record<string, number> = {};
		data.PROJECT_UPLOAD.forEach((file) => {
			sizeMap[file.name] = file.size;
		});
		setUploadedFileSizes((prev) => ({ ...prev, ...sizeMap }));

		try {
			// Upload files to the server first
			const uploaded = await sessionUpload(data.PROJECT_UPLOAD);

			const pixelReturn = await runEmbeddingQuery(
				uploaded.map((file) => file.fileLocation),
			);

			handleEmbeddingResponse(pixelReturn, "Successfully added document");
			setValue("PROJECT_UPLOAD", []);
			setOpen(false);
			setIsLoading(false);
			refreshFilesSafely();
		} catch (e) {
			toast.add({ type: "error", title: String(e) });
			setIsLoading(false);
		}
	});

	/**
	 * Delete a single file from the vector database.
	 * This removes both the file metadata and its embeddings.
	 */
	const deleteFile = async (file: FileExplorerProps) => {
		const { fileName } = file;
		setIsLoading(true);
		try {
			const response = await runPixel(`
            RemoveDocumentFromVectorDatabase(engine = "${id}", fileNames=["${fileName}"])
            `);

			const { output, operationType } = response.pixelReturn[0];

			if (operationType.indexOf("ERROR") === -1) {
				toast.add({
					type: "success",
					title: "Successfully removed document",
				});
			} else {
				toast.add({ type: "error", title: String(output) });
			}
		} catch (e) {
			toast.add({ type: "warning", title: String(e) });
		} finally {
			dropSelection();
			getFileDetails.refresh();
			setIsLoading(false);
		}
	};

	/**
	 * Delete multiple selected files from the vector database.
	 * Batch operation for efficiency when removing multiple files.
	 */
	const deleteSelectedFiles = async (files: FileExplorerProps[]) => {
		setIsLoading(true);
		const fileArray = buildFileArrayString(files);

		try {
			const response = await runPixel(`
                RemoveDocumentFromVectorDatabase(engine = "${id}", fileNames=[${fileArray}])
            `);

			const { output, operationType } = response.pixelReturn[0];

			if (operationType.indexOf("ERROR") === -1) {
				toast.add({
					type: "success",
					title: "Successfully removed document",
				});
			} else {
				toast.add({ type: "error", title: String(output) });
			}
		} catch (e) {
			toast.add({ type: "warning", title: String(e) });
		} finally {
			dropSelection();
			getFileDetails.refresh();
			setIsLoading(false);
			setFileToDelete(null);
		}
	};

	/**
	 * Download selected files from the vector database.
	 * Initiates a download of the original files (not embeddings).
	 */
	const downloadSelectedFiles = async (files: FileExplorerProps[]) => {
		setExportLoading(true);
		const fileArray = buildFileArrayString(files);
		const pixel = `META | VectorFileDownload(engine = "${id}", fileNames=[${fileArray}]);`;

		try {
			const response = await runPixel(pixel);
			const { output } = response.pixelReturn[0];
			download(String(output));
		} finally {
			setExportLoading(false);
		}
	};

	/**
	 * Create sort handler for table columns.
	 * Toggles between ascending and descending order.
	 * Supports sorting by name, size, and date.
	 */
	const createSortHandler = (property: string) => () => {
		const isAsc = order === "asc";
		const newOrder = isAsc ? "desc" : "asc";
		setOrder(newOrder);
		setOrderBy(property);
		setSelectedFiles([]);

		const sortedFiles = [...verifiedFiles].sort((a, b) => {
			if (property === "name") {
				return newOrder === "asc"
					? a.fileName.localeCompare(b.fileName)
					: b.fileName.localeCompare(a.fileName);
			}
			if (property === "size") {
				return newOrder === "asc"
					? a.fileSize - b.fileSize
					: b.fileSize - a.fileSize;
			}
			if (property === "date") {
				return newOrder === "asc"
					? new Date(a.lastModified).getTime() -
							new Date(b.lastModified).getTime()
					: new Date(b.lastModified).getTime() -
							new Date(a.lastModified).getTime();
			}
			return 0;
		});
		setValue("FILES", sortedFiles);
	};

	// A file that the table does not show must not stay selected, or Delete and
	// Download would take it too. So each change of the rows drops the selection.
	const goToPage = (page: number) => {
		dropSelection();
		setFilePage(page);
	};

	const pageFiles = verifiedFiles.slice(
		(filePage - 1) * NUM_RESULTS_PER_PAGE,
		filePage * NUM_RESULTS_PER_PAGE,
	);

	const renderLoadingRows = () => {
		return (
			<TableRow>
				<TableCell colSpan={5} className="h-50">
					<div className="flex flex-col items-center justify-center gap-2">
						<Spinner className="text-muted-foreground size-8" />
						<P className="text-muted-foreground text-sm">
							Loading documents...
						</P>
					</div>
				</TableCell>
			</TableRow>
		);
	};

	/**
	 * Render the row in place of the files: none, no match, or a refused list.
	 */
	const renderEmptyState = () => {
		const isFiltered = searchFilter.length > 0;
		if (getFileDetails.status === "ERROR") {
			return (
				<TableRow>
					<TableCell colSpan={5} className="h-50">
						<P className="text-foreground text-center font-medium">
							The files could not be loaded
						</P>
					</TableCell>
				</TableRow>
			);
		}
		return (
			<TableRow>
				<TableCell colSpan={5} className="h-50">
					<div className="flex flex-col items-center justify-center gap-2 text-center">
						<Upload className="text-muted-foreground h-12 w-12" />
						<P className="text-foreground font-medium">
							{isFiltered
								? "No files match your search"
								: "No files uploaded yet"}
						</P>
						<P className="text-muted-foreground text-sm">
							{isFiltered
								? "Try adjusting your search terms"
								: "Upload your first document to get started"}
						</P>
						{!isFiltered && !readOnly && (
							<Button
								onClick={() => setOpen(true)}
								size="sm"
								className="mt-2"
							>
								<Plus className="size-4" />
								Embed New Document
							</Button>
						)}
					</div>
				</TableCell>
			</TableRow>
		);
	};

	const successResults = embeddingResults.filter(
		(r) => r.status === "SUCCESS",
	);
	const failedResults = embeddingResults.filter((r) => r.status === "FAILED");

	return (
		<div className="flex w-full shrink-0 flex-col items-start justify-between gap-6">
			{showEmbeddingResults && embeddingResults.length > 0 && (
				<div
					className="bg-card border-edge w-full rounded-3xl border shadow-xs"
					data-testid="embedding-results-panel"
				>
					<div className="border-edge flex items-center justify-between border-b px-4 py-3">
						<div className="flex min-w-0 flex-1 items-center gap-3">
							<Button
								variant="ghost"
								size="sm"
								onClick={() =>
									setIsEmbeddingResultsCollapsed(
										(prev) => !prev,
									)
								}
								className="text-foreground h-8 gap-2 px-2"
								data-testid="embedding-results-toggle"
							>
								{isEmbeddingResultsCollapsed ? (
									<ChevronDown className="size-4" />
								) : (
									<ChevronUp className="size-4" />
								)}
								<H4>Embedding Results</H4>
							</Button>

							{successResults.length > 0 && (
								<span
									className="border-edge bg-secondary text-foreground inline-flex items-center gap-1.5 rounded-full border px-2.5 py-0.5 text-xs font-medium"
									data-testid="embedding-results-success-badge"
								>
									<CheckCircle2 className="text-success size-3" />
									{successResults.length} Succeeded
								</span>
							)}

							{failedResults.length > 0 && (
								<span
									className="border-edge bg-secondary text-foreground inline-flex items-center gap-1.5 rounded-full border px-2.5 py-0.5 text-xs font-medium"
									data-testid="embedding-results-failed-badge"
								>
									<AlertCircle className="text-destructive size-3" />
									{failedResults.length} Failed
								</span>
							)}
						</div>

						<div className="flex items-center gap-2">
							<Button
								variant="ghost"
								size="icon"
								onClick={() => setShowEmbeddingResults(false)}
								className="size-8 shrink-0"
								aria-label="Dismiss embedding results"
								data-testid="embedding-results-close"
							>
								<X className="size-4" />
							</Button>
						</div>
					</div>

					{!isEmbeddingResultsCollapsed && (
						<div className="divide-border max-h-60 divide-y overflow-y-auto">
							{embeddingResults.map((result) => {
								const isFailed = result.status === "FAILED";
								const isExpanded = expandedErrors.has(
									result.fileName,
								);
								return (
									<div
										key={result.fileName}
										className="px-4 py-3"
										data-testid={`embedding-result-row-${result.fileName}`}
									>
										<div className="flex items-center justify-between gap-3">
											<div className="flex min-w-0 flex-1 items-center gap-2.5">
												{isFailed ? (
													<AlertCircle className="text-destructive size-4 shrink-0" />
												) : (
													<CheckCircle2 className="text-success size-4 shrink-0" />
												)}
												<span
													className="text-foreground truncate text-sm font-medium"
													title={result.fileName}
												>
													{result.fileName}
												</span>
											</div>

											<div className="flex shrink-0 items-center gap-2">
												{uploadedFileSizes[
													result.fileName
												] !== undefined && (
													<span className="text-muted-foreground text-xs">
														{formatFileSize(
															uploadedFileSizes[
																result.fileName
															],
														)}
													</span>
												)}
												{!isFailed ? (
													<span className="text-muted-foreground text-xs">
														{result.insertedRecords}{" "}
														{result.insertedRecords ===
														1
															? "record"
															: "records"}{" "}
														inserted
													</span>
												) : (
													<Button
														variant="ghost"
														size="sm"
														onClick={() =>
															toggleErrorExpand(
																result.fileName,
															)
														}
														className="text-muted-foreground hover:text-foreground h-7 gap-1 px-2 text-xs"
														data-testid={`embedding-result-details-${result.fileName}`}
													>
														Details
														{isExpanded ? (
															<ChevronUp className="size-3" />
														) : (
															<ChevronDown className="size-3" />
														)}
													</Button>
												)}
											</div>
										</div>

										{isFailed &&
											isExpanded &&
											result.error && (
												<div
													className="border-edge bg-secondary mt-2.5 ml-[26px] rounded-md border p-3"
													data-testid={`embedding-result-error-${result.fileName}`}
												>
													<P className="text-destructive mb-1.5 text-xs font-semibold">
														{
															result.error
																.errorMessage
														}
													</P>
													<P className="text-muted-foreground font-mono text-xs leading-relaxed break-all">
														{
															result.error
																.techErrorMessage
														}
													</P>
												</div>
											)}
									</div>
								);
							})}
						</div>
					)}
				</div>
			)}

			<div className="bg-card border-edge w-full rounded-3xl border shadow-xs">
				<div className="border-edge flex flex-wrap items-center justify-between gap-y-2 self-stretch border-b">
					<div className="flex items-center gap-2.5 px-4 py-3">
						<H4>Files</H4>
					</div>

					<div className="flex flex-wrap items-center gap-2 px-4 pb-2 sm:pb-0">
						<div className="relative">
							<Search className="text-muted-foreground absolute top-1/2 left-3 size-4 -translate-y-1/2" />
							<Input
								ref={fileSearchRef}
								placeholder="Search Files"
								className="h-9 w-[140px] pl-9 sm:w-[200px]"
								value={searchFilter}
								onChange={(e) => {
									setValue("SEARCH_FILTER", e.target.value);
									setSelectedFiles([]);
								}}
								data-testid="file-search"
							/>
						</div>
						{selectedFiles.length > 0 && !readOnly && (
							<Button
								variant="outline"
								size="sm"
								onClick={() => {
									setFilesToDelete(selectedFiles);
									setDeleteFilesModal(true);
								}}
								data-testid="delete-files-btn"
								className="text-destructive hover:text-destructive"
							>
								Delete Selected
							</Button>
						)}
						{selectedFiles.length > 0 && (
							<Button
								disabled={exportLoading}
								variant="outline"
								size="sm"
								onClick={() =>
									downloadSelectedFiles(selectedFiles)
								}
								data-testid="download-files-btn"
							>
								{exportLoading ? (
									<Spinner className="size-4" />
								) : (
									<Download className="size-4" />
								)}
								Download
							</Button>
						)}
						<Button
							onClick={() => setOpen(true)}
							size="sm"
							data-testid="embed-new-document-btn"
							className={readOnly ? "hidden" : undefined}
						>
							<Plus className="size-4" />
							<span className="hidden sm:inline">
								Embed New Document
							</span>
							<span className="sm:hidden">Embed</span>
						</Button>
					</div>
				</div>

				<div className="overflow-x-auto">
					<Table>
						<TableHeader>
							<TableRow>
								<TableHead className="w-12">
									<Checkbox
										disabled={
											getFileDetails.status !== "SUCCESS"
										}
										checked={
											selectedFiles.length ===
												pageFiles.length &&
											pageFiles.length > 0
										}
										onCheckedChange={() => {
											if (
												selectedFiles.length !==
												pageFiles.length
											) {
												setSelectedFiles(pageFiles);
											} else {
												setSelectedFiles([]);
											}
										}}
										data-testid="files-checkbox"
									/>
								</TableHead>

								{headCell.map((cell) => (
									<TableHead key={cell.id}>
										<Button
											variant="ghost"
											size="xs"
											onClick={createSortHandler(cell.id)}
											// the label lines up with the cells under it
											className="-ms-2"
											data-testid={`sort-${cell.id}`}
										>
											{cell.label}
											{orderBy === cell.id &&
												(order === "asc" ? " ↑" : " ↓")}
										</Button>
									</TableHead>
								))}

								<TableHead>Action</TableHead>
							</TableRow>
						</TableHeader>
						<TableBody>
							{getFileDetails.status === "LOADING" ||
							getFileDetails.status === "INITIAL"
								? renderLoadingRows()
								: getFileDetails.status === "ERROR" ||
										verifiedFiles.length === 0
									? renderEmptyState()
									: verifiedFiles.map((_x, i) => {
											if (
												i >=
													filePage *
														NUM_RESULTS_PER_PAGE -
														NUM_RESULTS_PER_PAGE &&
												i <
													filePage *
														NUM_RESULTS_PER_PAGE
											) {
												const file = verifiedFiles[i];
												if (!file) return null;

												const isSelected =
													selectedFiles.some(
														(v) =>
															v.fileName ===
															file.fileName,
													);

												return (
													<TableRow
														// biome-ignore lint/suspicious/noArrayIndexKey: file rows can share a name, so the position is part of the key
														key={`${file.fileName}-${i}`}
													>
														<TableCell>
															<Checkbox
																checked={
																	isSelected
																}
																onCheckedChange={() => {
																	if (
																		isSelected
																	) {
																		setSelectedFiles(
																			selectedFiles.filter(
																				(
																					u,
																				) =>
																					u.fileName !==
																					file.fileName,
																			),
																		);
																	} else {
																		setSelectedFiles(
																			[
																				...selectedFiles,
																				file,
																			],
																		);
																	}
																}}
																data-testid={`file-checkbox-${file.fileName}`}
															/>
														</TableCell>
														<TableCell>
															{file.fileName}
														</TableCell>
														<TableCell>
															{file.lastModified}
														</TableCell>
														<TableCell>
															{formatFileSize(
																file.fileSize *
																	1024,
															)}
														</TableCell>
														<TableCell>
															{!readOnly && (
																<Button
																	variant="ghost"
																	size="icon"
																	// the icon lines up with the header
																	className="-ms-2"
																	onClick={() => {
																		setDeleteFileModal(
																			true,
																		);
																		setFileToDelete(
																			file,
																		);
																	}}
																	data-testid={`delete-file-${file.fileName}`}
																>
																	<Trash2 className="size-4" />
																</Button>
															)}
														</TableCell>
													</TableRow>
												);
											}
											return null;
										})}
						</TableBody>
						<TableFooter>
							<TableRow>
								<TableCell colSpan={5}>
									<div className="flex items-center justify-end gap-4 px-2">
										<div
											className="text-muted-foreground text-sm"
											data-testid="pagination-summary"
										>
											{(filePage - 1) *
												NUM_RESULTS_PER_PAGE +
												1}
											-
											{Math.min(
												filePage * NUM_RESULTS_PER_PAGE,
												filteredFileCount,
											)}{" "}
											of {filteredFileCount}
										</div>
										<div className="flex gap-1">
											<Button
												variant="outline"
												size="icon-sm"
												onClick={() => goToPage(1)}
												disabled={filePage === 1}
												data-testid="pagination-first"
											>
												{"<<"}
											</Button>
											<Button
												variant="outline"
												size="icon-sm"
												onClick={() =>
													goToPage(
														Math.max(
															1,
															filePage - 1,
														),
													)
												}
												disabled={filePage === 1}
												data-testid="pagination-prev"
											>
												{"<"}
											</Button>
											<Button
												variant="outline"
												size="icon-sm"
												onClick={() =>
													goToPage(
														Math.min(
															Math.ceil(
																filteredFileCount /
																	NUM_RESULTS_PER_PAGE,
															),
															filePage + 1,
														),
													)
												}
												disabled={
													filePage >=
													Math.ceil(
														filteredFileCount /
															NUM_RESULTS_PER_PAGE,
													)
												}
												data-testid="pagination-next"
											>
												{">"}
											</Button>
											<Button
												variant="outline"
												size="icon-sm"
												onClick={() =>
													goToPage(
														Math.ceil(
															filteredFileCount /
																NUM_RESULTS_PER_PAGE,
														),
													)
												}
												disabled={
													filePage >=
													Math.ceil(
														filteredFileCount /
															NUM_RESULTS_PER_PAGE,
													)
												}
												data-testid="pagination-last"
											>
												{">>"}
											</Button>
										</div>
									</div>
								</TableCell>
							</TableRow>
						</TableFooter>
					</Table>
				</div>
			</div>

			<Dialog
				open={open}
				onOpenChange={(value) => {
					if (!isLoading) setOpen(value);
				}}
			>
				<DialogContent
					aria-describedby={undefined}
					className="border-edge bg-background sm:max-w-xl"
					data-testid="file-upload-modal"
				>
					<div className="flex h-full w-full flex-col gap-4">
						<DialogTitle className="text-base leading-6 font-medium">
							Upload files
						</DialogTitle>
						<Controller
							name="PROJECT_UPLOAD"
							control={control}
							rules={{}}
							render={({ field }) => {
								return (
									<button
										type="button"
										disabled={isLoading}
										className="border-input bg-secondary hover:border-primary hover:bg-accent flex min-h-[220px] w-full cursor-pointer flex-col items-center justify-center rounded-lg border-2 border-dashed px-6 py-8 text-center transition-colors"
										onClick={() =>
											fileInputRef.current?.click()
										}
										onDragOver={handleDragOver}
										onDrop={handleDrop}
										data-testid="upload-dropzone"
									>
										<input
											ref={fileInputRef}
											type="file"
											accept=".pdf,.csv,.txt,.md,.doc,.ppt,.docx,.pptx,.json,.xml,.eml,.msg"
											className="hidden"
											onChange={handleFileChange}
											multiple={true}
										/>
										{field.value &&
										field.value.length > 0 ? (
											<div className="flex w-full max-w-[420px] flex-col items-center justify-center gap-2">
												<Upload className="text-muted-foreground h-12 w-12" />
												<P className="text-foreground font-medium">
													{field.value.length} file
													{field.value.length > 1
														? "s"
														: ""}{" "}
													selected
												</P>
												<P className="text-muted-foreground text-center text-sm wrap-break-word">
													{field.value
														.map((f) => f.name)
														.join(", ")}
												</P>
												<P className="text-muted-foreground mt-1 text-sm">
													Click or drag to replace
												</P>
											</div>
										) : (
											<div className="flex w-full max-w-[420px] flex-col items-center justify-center gap-3">
												<div className="bg-background flex h-14 w-14 items-center justify-center rounded-full">
													<Upload className="text-muted-foreground h-8 w-8" />
												</div>
												<div className="flex flex-col items-center gap-1 text-center">
													<P className="text-foreground font-medium">
														Drop your files here or
														click to browse
													</P>
													<P className="text-muted-foreground text-sm">
														Supports PDF, CSV, TXT,
														DOC, PPT, DOCX, PPTX,
														JSON, XML, EML, MSG
													</P>
												</div>
											</div>
										)}
									</button>
								);
							}}
						/>
						<div className="flex flex-row justify-end gap-2">
							<Button
								size="sm"
								variant="ghost"
								disabled={isLoading}
								onClick={() => setOpen(false)}
								data-testid="upload-modal-close-btn"
							>
								Close
							</Button>
							<Button
								size="sm"
								variant="default"
								disabled={
									isLoading ||
									watch("PROJECT_UPLOAD").length === 0
								}
								onClick={embedFile}
								data-testid="upload-modal-embed-btn"
							>
								{isLoading && <Spinner className="size-4" />}
								Embed
							</Button>
						</div>
						{isLoading && (
							<div className="mt-2" data-testid="upload-progress">
								<Progress value={uploadProgress} />
							</div>
						)}
					</div>
				</DialogContent>
			</Dialog>

			{/* Delete Single File Modal */}
			<Dialog open={deleteFileModal} onOpenChange={setDeleteFileModal}>
				<DialogContent
					aria-describedby={undefined}
					className="border-edge bg-background max-w-md"
				>
					<div className="flex flex-col gap-4">
						<DialogTitle className="text-base leading-6 font-medium">
							Delete files?
						</DialogTitle>
						{fileToDelete && (
							<P>
								This will remove <b>{fileToDelete.fileName}</b>
							</P>
						)}
						<div className="flex justify-end gap-2">
							<Button
								variant="ghost"
								onClick={() => setDeleteFileModal(false)}
								data-testid="delete-file-close-btn"
							>
								Close
							</Button>
							<Button
								variant="destructive"
								onClick={() => {
									if (!fileToDelete) {
										console.error("No file to delete");
										return;
									}
									deleteFile(fileToDelete);
								}}
								// a closing question stays on the page for a moment
								disabled={isLoading || !deleteFileModal}
								data-testid="delete-file-confirm-btn"
							>
								{isLoading && <Spinner className="size-4" />}
								Confirm
							</Button>
						</div>
					</div>
				</DialogContent>
			</Dialog>

			{/* Delete Multiple Files Modal */}
			<Dialog open={deleteFilesModal} onOpenChange={setDeleteFilesModal}>
				<DialogContent
					aria-describedby={undefined}
					className="border-edge bg-background max-w-md"
				>
					<div className="flex flex-col gap-4">
						<DialogTitle className="text-base leading-6 font-medium">
							Delete files?
						</DialogTitle>
						<P>
							This will remove{" "}
							<b>
								{filesToDelete
									.map((file) => file.fileName)
									.join(", ")}
							</b>
						</P>
						<div className="flex justify-end gap-2">
							<Button
								variant="ghost"
								onClick={() => setDeleteFilesModal(false)}
								data-testid="delete-files-close-btn"
							>
								Close
							</Button>
							<Button
								variant="destructive"
								disabled={isLoading || !deleteFilesModal}
								onClick={() =>
									deleteSelectedFiles(filesToDelete)
								}
								data-testid="delete-files-confirm-btn"
							>
								{isLoading && <Spinner className="size-4" />}
								Confirm
							</Button>
						</div>
					</div>
				</DialogContent>
			</Dialog>
		</div>
	);
};
