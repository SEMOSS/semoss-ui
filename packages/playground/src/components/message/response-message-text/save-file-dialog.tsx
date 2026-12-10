import { useEffect, useState } from "react";
import { Button } from "@semoss/ui/button";
import {
	Dialog,
	DialogContent,
	DialogFooter,
	DialogHeader,
	DialogTitle,
} from "@semoss/ui/dialog";
import { Input } from "@semoss/ui/input";
import { toast } from "@semoss/ui/toast";
import { getErrorMessage } from "@semoss/utility/error";
import type { RoomStore } from "@/stores";

interface SaveFileDialogProps {
	open: boolean;
	content: string;
	onClose: (success?: boolean) => void;
	room?: RoomStore;
	extension: string;
}

const createCodeFilePathFromName = (name: string, extension: string) => {
	const baseName = name.trim().replace(/\.[^./\\]+$/, "");
	const safeName = baseName
		.replace(/[\\/:*?"<>|]/g, "-")
		.replace(/\s+/g, "-");
	const resolvedName = safeName || `save-code-response-${Date.now()}`;

	return `${resolvedName}.${extension}`;
};

export const SaveFileDialog = ({
	open,
	content,
	onClose,
	room,
	extension,
}: SaveFileDialogProps) => {
	const [fileName, setFileName] = useState("");
	const [isSaving, setIsSaving] = useState(false);

	useEffect(() => {
		if (!open) {
			setFileName("");
			setIsSaving(false);
		}
	}, [open]);

	const handleSave = async () => {
		if (!room || !content || !fileName.trim()) return;

		const filePath = createCodeFilePathFromName(fileName, extension);

		try {
			setIsSaving(true);
			await room.runRoomPixel(
				`SaveInsightAssets(filePath=[${JSON.stringify(filePath)}], content=["<encode>${content}</encode>"]);`,
				false,
				false,
			);
			room.openFileSidebarPanel(filePath, undefined, { refresh: true });
			toast.add({
				type: "success",
				title: `Saved in room as ${filePath}`,
			});
			onClose(true);
		} catch (error) {
			toast.add({
				type: "error",
				title: getErrorMessage(error, "Failed to save file"),
			});
		} finally {
			setIsSaving(false);
		}
	};

	return (
		<Dialog
			open={open}
			onOpenChange={(nextOpen) => {
				if (!nextOpen) {
					onClose(false);
				}
			}}
		>
			<DialogContent>
				<DialogHeader>
					<DialogTitle>Save file</DialogTitle>
				</DialogHeader>
				<Input
					value={fileName}
					onChange={(event) => setFileName(event.target.value)}
					onKeyDown={(event) => {
						if (event.key === "Enter") {
							event.preventDefault();
							void handleSave();
						}
					}}
				/>
				<DialogFooter>
					<Button variant="outline" onClick={() => onClose(false)}>
						Cancel
					</Button>
					<Button
						onClick={() => void handleSave()}
						disabled={isSaving || !fileName.trim()}
					>
						{isSaving ? "Saving…" : "Save"}
					</Button>
				</DialogFooter>
			</DialogContent>
		</Dialog>
	);
};
