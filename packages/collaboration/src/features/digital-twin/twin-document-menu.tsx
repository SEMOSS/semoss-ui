import { Ellipsis } from "lucide-react";
import { useRef } from "react";
import { useTranslation } from "@semoss/i18n";
import { Button } from "@semoss/ui/button";
import {
	DropdownMenu,
	DropdownMenuContent,
	DropdownMenuItem,
	DropdownMenuTrigger,
} from "@semoss/ui/dropdown-menu";
import type { TwinFile } from "./api/digital-twin";

interface TwinDocumentMenuProps {
	file: TwinFile;
	/** Return focus to the menu button if the user cancels the confirmation. */
	onDelete: (trigger: HTMLButtonElement) => void;
}

/** Actions for a file in the persona's document library. */
export function TwinDocumentMenu({ file, onDelete }: TwinDocumentMenuProps) {
	const { t } = useTranslation("workspace");
	const trigger = useRef<HTMLButtonElement>(null);

	return (
		<DropdownMenu>
			<DropdownMenuTrigger
				render={
					<Button
						ref={trigger}
						type="button"
						variant="ghost"
						size="icon"
						className="text-muted-foreground me-2 pointer-coarse:size-11 pointer-fine:opacity-0 pointer-fine:group-focus-within/document:opacity-100 pointer-fine:group-hover/document:opacity-100 pointer-fine:data-popup-open:opacity-100"
						aria-label={t("actions.moreActions", {
							name: file.name,
						})}
						aria-description={file.path}
					/>
				}
			>
				<Ellipsis aria-hidden="true" />
			</DropdownMenuTrigger>
			<DropdownMenuContent align="end">
				<DropdownMenuItem
					variant="destructive"
					className="pointer-coarse:min-h-11"
					onClick={() => {
						if (trigger.current) onDelete(trigger.current);
					}}
				>
					{t("actions.delete")}
				</DropdownMenuItem>
			</DropdownMenuContent>
		</DropdownMenu>
	);
}
