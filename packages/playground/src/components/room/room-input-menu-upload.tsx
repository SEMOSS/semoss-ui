import { PaperclipIcon } from "lucide-react";
import { useTranslation } from "@semoss/i18n";
import { DropdownMenuItem } from "@semoss/ui/dropdown-menu";
import { useFileDrag } from "@/contexts/file-drag-context";

interface RoomInputMenuUploadProps {
	/** Callback when the item is selected */
	onSelect?: () => void;
	disabled?: boolean;
}

export const RoomInputMenuUpload = ({
	onSelect = () => null,
	disabled = false,
}: RoomInputMenuUploadProps) => {
	const { t } = useTranslation("room");
	const { openFilePicker } = useFileDrag();

	return (
		<DropdownMenuItem
			disabled={disabled}
			onClick={() => {
				openFilePicker();
				onSelect();
			}}
		>
			<PaperclipIcon aria-hidden="true" />
			<span className="flex-1">{t("menuUpload.attachDocument")}</span>
		</DropdownMenuItem>
	);
};
