import { FolderOpenIcon, SearchIcon } from "lucide-react";
import type React from "react";
import { useTranslation } from "@semoss/i18n";
import { Button } from "@semoss/ui/button";
import {
	Empty,
	EmptyContent,
	EmptyHeader,
	EmptyMedia,
	EmptyTitle,
} from "@semoss/ui/empty";
import type { FileExplorerApi } from "./file-explorer.types";

/** Props for the `FileExplorerEmpty` component. */
export interface FileExplorerEmptyProps {
	/** The explorer whose current listing has no items. */
	explorer: FileExplorerApi;
	/** Whether to offer a new file in an empty folder. */
	canCreate: boolean;
}

/**
 * What the explorer shows in place of rows when its current listing is empty.
 * An empty folder offers a new file when the explorer can create one, and a
 * search that matched nothing offers to clear it.
 */
export const FileExplorerEmpty: React.FC<FileExplorerEmptyProps> = ({
	explorer,
	canCreate,
}) => {
	const { t } = useTranslation("common");
	const { commands, header } = explorer;
	const isSearch = Boolean(header.search);

	return (
		<Empty data-testid="file-explorer-empty" className="py-10">
			<EmptyHeader>
				<EmptyMedia variant="icon">
					{isSearch ? (
						<SearchIcon aria-hidden />
					) : (
						<FolderOpenIcon aria-hidden />
					)}
				</EmptyMedia>
				<EmptyTitle className="text-sm">
					{isSearch
						? t("fileExplorer.noResults")
						: t("fileExplorer.emptyFolder")}
				</EmptyTitle>
			</EmptyHeader>
			{isSearch ? (
				<EmptyContent>
					<Button
						variant="outline"
						size="sm"
						onClick={() => header.setSearch("")}
					>
						{t("fileExplorer.clearSearch")}
					</Button>
				</EmptyContent>
			) : canCreate ? (
				<EmptyContent>
					<Button
						variant="secondary"
						size="sm"
						onClick={() =>
							commands.openNewFile(undefined, "add_file")
						}
					>
						{t("fileExplorer.contextMenu.newFile")}
					</Button>
				</EmptyContent>
			) : null}
		</Empty>
	);
};
