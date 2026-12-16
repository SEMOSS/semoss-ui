import { useEffect, useState } from "react";
import { useTranslation } from "@semoss/i18n";
import { uploadInsight } from "@semoss/sdk";
import { useInsight } from "@semoss/sdk/react";
import { Button } from "@semoss/ui/button";
import {
	Dialog,
	DialogContent,
	DialogFooter,
	DialogHeader,
	DialogTitle,
} from "@semoss/ui/dialog";
import { FileDropzone } from "@semoss/ui/file-dropzone";
import { Input } from "@semoss/ui/input";
import { Label } from "@semoss/ui/label";
import { runPixel } from "../../utility/pixel";
import { useTerminal } from "./terminal-context";

/** The upload dialog: picks files, then uploads and commits them to the browsed folder. */
export const UploadModal = () => {
	const terminal = useTerminal();
	const { actions, insightId } = useInsight();
	const { t } = useTranslation("dialog");
	const [submitting, setSubmitting] = useState(false);

	// Seed the locale-aware default comment when the dialog first opens.
	// biome-ignore lint/correctness/useExhaustiveDependencies: seeds the default only when the dialog opens; re-running on every edit would refill a cleared field
	useEffect(() => {
		if (terminal.upload.open && !terminal.upload.comment) {
			terminal.setUpload({
				comment: t("upload.comment", {
					timestamp: new Date().toLocaleString(),
				}),
			});
		}
	}, [terminal.upload.open]);

	const submit = async () => {
		if (terminal.upload.files.length === 0) {
			terminal.alert("warn", t("upload.errors.filesRequired"));
			return;
		}
		if (!terminal.upload.comment) {
			terminal.alert("warn", t("upload.errors.commentRequired"));
			return;
		}
		setSubmitting(true);
		try {
			let path = terminal.getBrowserPath();
			const space = terminal.getBrowserSpace();
			if (path.length > 0) path += "/";

			const uploaded = await uploadInsight(
				insightId || null,
				path,
				terminal.upload.files,
			);

			for (const file of uploaded.data ?? []) {
				await runPixel(
					actions,
					`CommitAsset(filePath=["${path}${file.fileName}"], comment=["${terminal.upload.comment}"], space=[${space ? `"${space}"` : ""}])`,
				);
			}

			terminal.closeUpload();
			terminal.requestBrowserRender();
		} catch (err) {
			terminal.alert(
				"error",
				err instanceof Error ? err.message : t("upload.errors.unknown"),
			);
		} finally {
			setSubmitting(false);
		}
	};

	return (
		<Dialog
			open={terminal.upload.open}
			onOpenChange={(open) => {
				if (!open && !submitting) terminal.closeUpload();
			}}
		>
			<DialogContent showCloseButton={false} className="sm:max-w-xl">
				<DialogHeader>
					<DialogTitle>{t("upload.title")}</DialogTitle>
				</DialogHeader>
				<div className="flex flex-col gap-3">
					<div className="flex flex-col gap-2">
						<span className="text-sm">
							{t("upload.fields.selectFile")}
						</span>
						<FileDropzone
							multiple
							disabled={submitting}
							value={terminal.upload.files}
							onChange={(value) =>
								terminal.setUpload({
									files: Array.isArray(value) ? value : [],
								})
							}
							description={t("upload.dropzone.drag")}
							removeLabel={() => t("upload.buttons.remove")}
						/>
					</div>
					<Label className="flex-col items-start gap-1">
						<span>{t("upload.fields.comment")}</span>
						<Input
							type="text"
							value={terminal.upload.comment}
							onChange={(e) =>
								terminal.setUpload({ comment: e.target.value })
							}
						/>
					</Label>
				</div>
				<DialogFooter>
					<Button
						variant="outline"
						onClick={terminal.closeUpload}
						disabled={submitting}
					>
						{t("upload.buttons.cancel")}
					</Button>
					<Button onClick={submit} disabled={submitting}>
						{t("upload.buttons.upload")}
					</Button>
				</DialogFooter>
			</DialogContent>
		</Dialog>
	);
};
