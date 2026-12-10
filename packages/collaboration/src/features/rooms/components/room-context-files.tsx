import { X } from "lucide-react";
import { useTranslation } from "@semoss/i18n";
import { Button } from "@semoss/ui/button";
import { Tooltip, TooltipContent, TooltipTrigger } from "@semoss/ui/tooltip";
import type { UploadedRoomFile } from "../api/upload-room-files";
import type { RoomSource } from "../source-import/room-source";

interface RoomContextFilesProps {
	/** Session-owned files queued for the next message. */
	files: readonly UploadedRoomFile[];
	/** Removes a queued file without deleting the saved file. */
	onRemove: (path: string) => void;
	/** Prevents changing the queue while the composer is unavailable. */
	isDisabled?: boolean;
	/** Give the imported conversation a readable label; retain the saved filename. */
	source?: RoomSource | null;
}

/** The same removable saved-file queue in a draft and a saved conversation. */
export function RoomContextFiles({
	files,
	onRemove,
	isDisabled = false,
	source,
}: RoomContextFilesProps) {
	const { t } = useTranslation("room");
	if (!files.length) return null;
	return (
		<ul
			aria-label={t("contextItems.label")}
			className="flex min-w-0 flex-wrap gap-2 px-3 pt-3"
		>
			{files.map((file) => (
				<li
					key={file.fileLocation}
					className="border-border flex max-w-full min-w-0 items-center gap-1 rounded-md border py-1 ps-3 pe-1 text-sm"
				>
					<span
						className="min-w-0 flex-1 truncate"
						title={file.fileName}
					>
						{source?.file.fileLocation === file.fileLocation
							? source.channel === "email"
								? "Email thread"
								: source.channel === "teams"
									? "Teams conversation"
									: "Source conversation"
							: file.fileName}
					</span>
					<Tooltip>
						<TooltipTrigger
							render={
								<Button
									type="button"
									variant="ghost"
									size="icon-sm"
									className="shrink-0 pointer-coarse:size-11"
									aria-label={t("contextItems.remove", {
										name: file.fileName,
									})}
									disabled={isDisabled}
									onClick={() => onRemove(file.fileLocation)}
								/>
							}
						>
							<X aria-hidden="true" />
						</TooltipTrigger>
						<TooltipContent>
							{t("contextItems.remove", { name: file.fileName })}
						</TooltipContent>
					</Tooltip>
				</li>
			))}
		</ul>
	);
}
