import { FileIcon, XIcon } from "lucide-react";
import { useId, useState } from "react";
import { useTranslation } from "@semoss/i18n";
import { useSessionInsight } from "@semoss/sdk/react";
import { Button } from "@semoss/ui/button";
import {
	Dialog,
	DialogContent,
	DialogDescription,
	DialogHeader,
	DialogTitle,
} from "@semoss/ui/dialog";
import { Spinner } from "@semoss/ui/spinner";
import { toast } from "@semoss/ui/toast";
import { throwOnPixelErrors } from "@/utility/pixel-errors";

type EmbedDocumentsOverlayProps = {
	open: boolean;
	onClose: (success: boolean) => void;
	knowledgeId: string;
};

export const EmbedDocumentsOverlay = ({
	open,
	knowledgeId,
	onClose,
}: EmbedDocumentsOverlayProps) => {
	const { t } = useTranslation(["knowledge", "common"]);
	const { run, upload } = useSessionInsight();
	const fileInputId = useId();
	const [files, setFiles] = useState<File[]>([]);
	const [isEmbedding, setIsEmbedding] = useState(false);

	const handleFileSelect = (e: React.ChangeEvent<HTMLInputElement>) => {
		const selectedFiles = Array.from(e.target.files || []);
		setFiles((prev) => [...prev, ...selectedFiles]);
	};

	const handleRemoveFile = (index: number) => {
		setFiles((prev) => prev.filter((_, i) => i !== index));
	};

	const handleEmbed = async () => {
		if (!knowledgeId) {
			toast.add({
				type: "error",
				title: t("embedMessages.selectKnowledgeSource"),
			});
			return;
		}

		if (files.length === 0) {
			toast.add({
				type: "error",
				title: t("embedMessages.selectDocument"),
			});
			return;
		}

		let embeddingsResponse: Awaited<ReturnType<typeof run>> | undefined;
		setIsEmbedding(true);
		try {
			// Upload the files
			const uploaded = await upload(files);

			// Create the embeddings
			const filePaths = uploaded
				.map(({ fileLocation }) => `"${fileLocation}"`)
				.join(", ");

			embeddingsResponse = await run<
				[
					{
						database_id: string;
					},
				]
			>(`CreateEmbeddingsFromDocuments(
				engine=["${knowledgeId}"],
				filePaths=[${filePaths}]
			);`).then(throwOnPixelErrors);

			toast.add({
				type: "success",
				title: t("embedMessages.embedSuccess"),
			});
			setFiles([]);
			onClose(true);
		} catch (e) {
			toast.add({ type: "error", title: t("embedMessages.embedFailed") });
			console.error(e);
			console.log(embeddingsResponse?.pixelReturn[0]?.output);
		} finally {
			setIsEmbedding(false);
		}
	};

	const [isDragging, setIsDragging] = useState(false);

	const handleDragOver = (e: React.DragEvent<HTMLElement>) => {
		e.preventDefault();
		e.stopPropagation();
		setIsDragging(true);
	};

	const handleDragLeave = (e: React.DragEvent<HTMLElement>) => {
		e.preventDefault();
		e.stopPropagation();
		setIsDragging(false);
	};

	const handleDrop = (e: React.DragEvent<HTMLElement>) => {
		e.preventDefault();
		e.stopPropagation();
		setIsDragging(false);
		const droppedFiles = Array.from(e.dataTransfer.files || []);
		setFiles((prev) => [...prev, ...droppedFiles]);
	};

	return (
		<Dialog open={open} onOpenChange={() => onClose(false)}>
			<DialogContent className="max-w-md">
				<DialogHeader>
					<DialogTitle>{t("embedDocuments.title")}</DialogTitle>
					<DialogDescription>
						{t("embedDocuments.description")}
					</DialogDescription>
				</DialogHeader>

				<div className="space-y-4">
					<div>
						<label
							htmlFor={fileInputId}
							className="mb-2 block text-sm font-medium"
						>
							{t("embedDocuments.documents")}
						</label>
						<button
							type="button"
							className={`w-full rounded-md border-2 border-dashed p-4 text-start transition-colors ${
								isDragging
									? "border-ring bg-accent"
									: "border-border"
							}`}
							onDragOver={handleDragOver}
							onDragLeave={handleDragLeave}
							onDrop={handleDrop}
							onClick={() => {
								document.getElementById(fileInputId)?.click();
							}}
						>
							<input
								type="file"
								multiple
								onChange={handleFileSelect}
								disabled={isEmbedding}
								className="hidden"
								id={fileInputId}
							/>
							<label
								htmlFor={fileInputId}
								className="hover:text-foreground text-muted-foreground cursor-pointer text-sm"
							>
								{t("embedDocuments.selectFiles")}
							</label>
						</button>

						{files.length > 0 && (
							<div className="mt-3 max-h-[200px] w-full overflow-y-auto pe-2">
								<div className="space-y-2">
									{files.map((file, index) => (
										<div
											// biome-ignore lint/suspicious/noArrayIndexKey: a picked list may hold same-named files; the index keeps keys unique
											key={`${file.name}-${index}`}
											className="flex max-w-xs items-start justify-between gap-2 overflow-hidden rounded-md border px-3 py-2 text-sm"
										>
											<div className="flex min-w-0 flex-1 items-start gap-2 overflow-hidden">
												<FileIcon className="mt-0.5 h-4 w-4 shrink-0" />
												<span className="truncate break-all">
													{file.name}
												</span>
											</div>
											<button
												type="button"
												onClick={() =>
													handleRemoveFile(index)
												}
												disabled={isEmbedding}
												className="hover:bg-destructive/10 shrink-0 rounded p-1"
												aria-label={t(
													"embedDocuments.removeFile",
												)}
											>
												<XIcon className="h-4 w-4" />
											</button>
										</div>
									))}
								</div>
							</div>
						)}
					</div>

					<div className="flex justify-end gap-2">
						<Button
							variant="outline"
							onClick={() => {
								onClose(false);
								setFiles([]);
							}}
							disabled={isEmbedding}
						>
							{t("common:buttons.cancel")}
						</Button>
						<Button
							onClick={handleEmbed}
							disabled={files.length === 0 || isEmbedding}
						>
							{isEmbedding ? (
								<>
									<Spinner className="me-2 h-4 w-4" />
									{t("embedDocuments.embedding")}
								</>
							) : (
								t("embedDocuments.embedButton")
							)}
						</Button>
					</div>
				</div>
			</DialogContent>
		</Dialog>
	);
};
