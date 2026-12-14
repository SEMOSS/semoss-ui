import { ChevronDownIcon } from "lucide-react";
import { type ReactNode, type Ref, useId, useState } from "react";
import { useTranslation } from "@semoss/i18n";
import { Button } from "@semoss/ui/button";
import { Popover, PopoverContent, PopoverTrigger } from "@semoss/ui/popover";
import { Spinner } from "@semoss/ui/spinner";
import { TreeView, TreeViewItem } from "@semoss/ui/tree-view";
import { Muted, Small } from "@semoss/ui/typography";
import { cn } from "@semoss/ui/utils";
import {
	type ConnectorErrorInfo,
	getConnectorErrorKey,
} from "../core/connector-pixel";
import {
	buildMailFolderTree,
	INBOX,
	type MailFolderNode,
} from "./mail.folders";
import type { MailFolder } from "./mail.types";
import type { MailFoldersMore } from "./use-mail-folders";

/** Props for {@link MailFolderPicker}. */
interface MailFolderPickerProps {
	/** Focus target after drilling into an inline subfolder. */
	buttonRef?: Ref<HTMLButtonElement>;
	/** The mailbox's folders, each right after the one it sits in. */
	folders: MailFolder[];
	/** The id of the folder being read. */
	value: string;
	/** What the folder being read is called, shown on the closed picker. */
	label: string;
	/** Called with the id of the folder the user picks. */
	onValueChange: (folderId: string) => void;
	/** Given while the mailbox holds folders that were not read: the tree then says how many it shows and offers the rest. */
	more?: MailFoldersMore;
	/** Whether the mailbox's folders are still being read. Only the inbox is known until they are, so the picker says so. */
	isLoading?: boolean;
	/** Why the mailbox's folders could not be read, when they could not: the inbox is all the picker has then too, so it says why. */
	error?: ConnectorErrorInfo | null;
	/** Reads the mailbox's folders again, offered under {@link error}. */
	onRetry?: () => void;
}

/**
 * The folder a mailbox is read from, picked from its folder tree the way a
 * mail app shows it: a folder that holds others opens and closes with its
 * chevron, the inbox starts open, and each folder shows how many of its
 * emails nobody has opened. Picking a folder, nested or not, reads it and
 * closes the tree. A mailbox with more folders than were read says how many
 * are shown under the tree, where it stays in view however far the tree is
 * scrolled: the count is what changes when the folders just read sit in a
 * folder that is closed. While the folders are still being read the picker
 * says so on its button and under the tree, so that the inbox, the one
 * folder known by then, does not pass for the only one. Where they could not
 * be read, it says why under the tree and offers to read them again.
 */
export const MailFolderPicker = ({
	buttonRef,
	folders,
	value,
	label,
	onValueChange,
	more,
	isLoading,
	error,
	onRetry,
}: MailFolderPickerProps) => {
	const { t } = useTranslation("connectors");
	const [isOpen, setIsOpen] = useState(false);
	const treeId = useId();
	const [expanded, setExpanded] = useState<string[]>(() => [
		`${treeId}-${INBOX}`,
	]);
	const tree = buildMailFolderTree(folders);

	/**
	 * Read the folder picked, and close the tree.
	 *
	 * @param folder - The folder.
	 */
	const handleSelect = (folder: MailFolder) => {
		onValueChange(folder.id);
		setIsOpen(false);
	};

	/**
	 * The tree's items for one level of folders, each holding its own.
	 *
	 * @param nodes - The folders of the level.
	 * @return The items.
	 */
	const renderLevel = (nodes: MailFolderNode[]): ReactNode =>
		nodes.map(({ folder, children }) => {
			const isSelected = folder.id === value;
			const unread = folder.unreadCount ?? 0;
			return (
				<TreeViewItem
					key={folder.id}
					id={`${treeId}-${folder.id}`}
					item={folder}
					aria-selected={isSelected}
					rowClassName={cn(
						isSelected && "bg-accent text-accent-foreground",
					)}
					label={
						<span className="flex min-w-0 items-center justify-between gap-2 text-sm">
							<span
								className={cn(
									"truncate",
									unread > 0 && "font-medium",
								)}
							>
								{folder.name}
							</span>
							{unread > 0 ? (
								<span className="text-info shrink-0 text-xs font-medium">
									<span aria-hidden>{unread}</span>
									<span className="sr-only">
										{t("mail.unreadCount", {
											count: unread,
										})}
									</span>
								</span>
							) : null}
						</span>
					}
				>
					{children.length > 0 ? renderLevel(children) : null}
				</TreeViewItem>
			);
		});

	return (
		<Popover open={isOpen} onOpenChange={setIsOpen}>
			<PopoverTrigger
				render={
					<Button
						ref={buttonRef}
						variant="outline"
						size="sm"
						className="h-8 max-w-full min-w-24 flex-1 justify-between gap-2 px-3 font-normal"
						aria-label={t("mail.folderPicker", { folder: label })}
						aria-busy={isLoading}
					/>
				}
			>
				<span className="truncate">{label}</span>
				{/* in the chevron's place, so a narrow picker keeps its room for the folder's name */}
				{isLoading ? (
					<Spinner aria-hidden className="shrink-0" />
				) : (
					<ChevronDownIcon
						aria-hidden
						className="text-muted-foreground size-4 shrink-0"
					/>
				)}
			</PopoverTrigger>
			<PopoverContent
				align="start"
				// design-lint-disable-next-line arbitrary-size -- the tree is as wide as its trigger, which only Base UI measures, through this variable
				className="flex max-h-96 w-(--anchor-width) min-w-56 flex-col p-0"
			>
				<div className="min-h-0 flex-1 overflow-y-auto p-1">
					<TreeView
						aria-label={t("mail.folder")}
						expanded={expanded}
						onExpandChange={setExpanded}
						onItemSelect={handleSelect}
					>
						{renderLevel(tree)}
					</TreeView>
				</div>
				{isLoading ? (
					<output className="border-border text-muted-foreground flex shrink-0 items-center gap-2 border-t p-2 text-sm">
						<Spinner aria-hidden />
						{t("mail.loadingFolders")}
					</output>
				) : null}
				{error ? (
					<div className="border-border flex shrink-0 flex-col items-start gap-2 border-t p-2">
						<Small>{t("mail.foldersLoadError")}</Small>
						<Muted role="alert">
							{t(getConnectorErrorKey(error), {
								message: error.message,
							})}
						</Muted>
						{onRetry ? (
							<Button
								variant="outline"
								size="sm"
								onClick={onRetry}
							>
								{t("common.retry")}
							</Button>
						) : null}
					</div>
				) : null}
				{more ? (
					<div className="border-border flex shrink-0 flex-col items-start gap-2 border-t p-2">
						<Small>
							{t("mail.foldersIncomplete", {
								count: folders.length,
							})}
						</Small>
						{more.error ? (
							<Muted role="alert">
								{t(getConnectorErrorKey(more.error), {
									message: more.error.message,
								})}
							</Muted>
						) : null}
						<Button
							variant="outline"
							size="sm"
							disabled={more.isLoading}
							onClick={more.load}
						>
							{more.isLoading ? <Spinner aria-hidden /> : null}
							{t(
								more.isLoading
									? "common.loadingMore"
									: "mail.showMoreFolders",
							)}
						</Button>
					</div>
				) : null}
			</PopoverContent>
		</Popover>
	);
};
