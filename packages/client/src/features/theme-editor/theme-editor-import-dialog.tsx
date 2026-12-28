import { useState } from "react";
import { useTranslation } from "@semoss/i18n";
import {
	isPlatformTheme,
	type PlatformThemeMap,
	parsePlatformTheme,
} from "@semoss/shared";
import { Alert, AlertDescription } from "@semoss/ui/alert";
import {
	Dialog,
	DialogContent,
	DialogHeader,
	DialogTitle,
} from "@semoss/ui/dialog";
import { FileDropzone } from "@semoss/ui/file-dropzone";
import { getErrorMessage } from "@semoss/utility/error";
import { tryParseJson } from "@semoss/utility/json";

/** Props for {@link ThemeEditorImportDialog}. */
export interface ThemeEditorImportDialogProps {
	open: boolean;
	onOpenChange: (open: boolean) => void;
	/** Saves the theme; rejects when the server refuses it. */
	onImport: (name: string, theme: PlatformThemeMap) => Promise<void>;
}

/**
 * Import a `theme.json`: dropping or picking a file saves it as a new, inactive theme named after
 * the file, and closes. A file that is not a theme in the current format is refused here, before
 * anything is sent.
 */
export const ThemeEditorImportDialog = ({
	open,
	onOpenChange,
	onImport,
}: ThemeEditorImportDialogProps) => {
	const { t } = useTranslation("themeEditor");
	const [error, setError] = useState("");
	const [busy, setBusy] = useState(false);

	const handleFile = async (file: File) => {
		setError("");
		const raw = tryParseJson(await file.text());
		if (!isPlatformTheme(raw)) {
			setError(t("import.invalid"));
			return;
		}
		setBusy(true);
		try {
			// parsed like a saved theme, so only values an app can read are kept
			await onImport(
				file.name.replace(/\.json$/i, "") || file.name,
				parsePlatformTheme(raw),
			);
			onOpenChange(false);
		} catch (reason) {
			setError(getErrorMessage(reason, t("errors.create")));
		} finally {
			setBusy(false);
		}
	};

	return (
		<Dialog
			open={open}
			onOpenChange={(next) => {
				if (!next) setError("");
				onOpenChange(next);
			}}
		>
			<DialogContent closeLabel={t("actions.close")}>
				<DialogHeader>
					<DialogTitle>{t("import.title")}</DialogTitle>
				</DialogHeader>
				<FileDropzone
					value={null}
					extensions={[".json"]}
					disabled={busy}
					description={t("import.description")}
					onChange={(value) => {
						const file = Array.isArray(value) ? value[0] : value;
						if (file) void handleFile(file);
					}}
					onReject={() => setError(t("import.invalid"))}
				/>
				{error ? (
					<Alert variant="destructive">
						<AlertDescription>{error}</AlertDescription>
					</Alert>
				) : null}
			</DialogContent>
		</Dialog>
	);
};
