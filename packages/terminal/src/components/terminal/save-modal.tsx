import { useEffect, useRef, useState } from "react";
import { useTranslation } from "@semoss/i18n";
import { useInsight } from "@semoss/sdk/react";
import { Button } from "@semoss/ui/button";
import {
	Dialog,
	DialogContent,
	DialogFooter,
	DialogHeader,
	DialogTitle,
} from "@semoss/ui/dialog";
import { Input } from "@semoss/ui/input";
import { Label } from "@semoss/ui/label";
import type { SelectedFile } from "../../types";
import { runPixel } from "../../utility/pixel";
import { useTerminal } from "./terminal-context";

/** The save dialog: names and commits the open file (a new file also gets its name here). */
export const SaveModal = () => {
	const terminal = useTerminal();
	const { actions } = useInsight();
	const { t } = useTranslation("dialog");
	const [submitting, setSubmitting] = useState(false);
	const nameInputRef = useRef<HTMLInputElement | null>(null);

	// Seed the locale-aware default comment when the dialog first opens.
	// The context leaves the field empty so the dialog can localize it here.
	// biome-ignore lint/correctness/useExhaustiveDependencies: seeds the default only when the dialog opens; re-running on every edit would refill a cleared field
	useEffect(() => {
		if (terminal.save.open && !terminal.save.comment) {
			terminal.setSave({
				comment: t("save.comment", {
					timestamp: new Date().toLocaleString(),
				}),
			});
		}
	}, [terminal.save.open]);

	const submit = async () => {
		if (!terminal.save.name) {
			terminal.alert("warn", t("save.errors.nameRequired"));
			return;
		}
		if (!terminal.save.comment) {
			terminal.alert("warn", t("save.errors.commentRequired"));
			return;
		}

		const selected = terminal.save.selected as SelectedFile;
		let path = selected.path;
		let space = selected.space;

		if (selected.new) {
			const browserPath = terminal.getBrowserPath();
			path = browserPath
				? `${browserPath}/${terminal.save.name}`
				: terminal.save.name;
			space = terminal.getBrowserSpace();
		}

		setSubmitting(true);
		try {
			const saveResp = await runPixel<string>(
				actions,
				`SaveAsset(fileName=["${path}"], content=["<encode>${selected.updated}</encode>"], space=[${space ? `"${space}"` : ""}])`,
			);
			if (
				!saveResp ||
				saveResp.operationType.some(
					(opType) => opType.indexOf("ERROR") > -1,
				)
			) {
				terminal.alert("error", t("save.errors.saveFailed"));
				return;
			}

			await runPixel(
				actions,
				`CommitAsset(filePath=["${path}"], comment=["${terminal.save.comment}"], space=[${space ? `"${space}"` : ""}])`,
			);

			terminal.updateFile({
				new: false,
				name: terminal.save.name,
				path,
				content: selected.updated,
			});

			terminal.requestBrowserRender();
			terminal.closeSave();
		} catch (err) {
			terminal.alert(
				"error",
				err instanceof Error ? err.message : t("save.errors.unknown"),
			);
		} finally {
			setSubmitting(false);
		}
	};

	return (
		<Dialog
			open={terminal.save.open}
			onOpenChange={(open) => {
				if (!open && !submitting) terminal.closeSave();
			}}
		>
			<DialogContent
				showCloseButton={false}
				className="sm:max-w-xl"
				initialFocus={
					terminal.save.selected.new ? nameInputRef : undefined
				}
			>
				<DialogHeader>
					<DialogTitle>{t("save.title")}</DialogTitle>
				</DialogHeader>
				<div className="flex flex-col gap-3">
					<Label className="flex-col items-start gap-1">
						<span>{t("save.fields.name")}</span>
						<Input
							ref={nameInputRef}
							type="text"
							value={terminal.save.name}
							disabled={!terminal.save.selected.new}
							onChange={(e) =>
								terminal.setSave({ name: e.target.value })
							}
						/>
					</Label>
					<Label className="flex-col items-start gap-1">
						<span>{t("save.fields.comment")}</span>
						<Input
							type="text"
							value={terminal.save.comment}
							onChange={(e) =>
								terminal.setSave({ comment: e.target.value })
							}
						/>
					</Label>
				</div>
				<DialogFooter>
					<Button
						variant="outline"
						onClick={terminal.closeSave}
						disabled={submitting}
					>
						{t("save.buttons.cancel")}
					</Button>
					<Button
						onClick={submit}
						disabled={
							submitting ||
							!terminal.save.name ||
							!terminal.save.comment
						}
					>
						{t("save.buttons.save")}
					</Button>
				</DialogFooter>
			</DialogContent>
		</Dialog>
	);
};
