import { ChevronDownIcon, FolderIcon } from "lucide-react";
import { useId, useState } from "react";
import { useTranslation } from "@semoss/i18n";
import { Button } from "@semoss/ui/button";
import { Checkbox } from "@semoss/ui/checkbox";
import { Spinner } from "@semoss/ui/spinner";
import { Muted } from "@semoss/ui/typography";
import { cn } from "@semoss/ui/utils";
import { getConnectorErrorKey } from "../core/connector-pixel";
import { getMailFolderLabel } from "./mail.folders";
import type { MailFolder } from "./mail.types";
import type { MailFolders } from "./use-mail-folders";

/** The folder being browsed and the folders checked for a copy are independent. */
interface MailFolderSelectionListProps {
	folders: MailFolders;
	onBrowse: (folder: MailFolder) => void;
	selected: ReadonlySet<string>;
	onToggle: (folder: MailFolder) => void;
	onReview: () => void;
	isReading: boolean;
	/** Another mail selection is already being prepared for review. */
	disabled?: boolean;
}

/** Browse or check the current folder’s immediate subfolders before copying their mail. */
export const MailFolderSelectionList = ({
	folders,
	onBrowse,
	selected,
	onToggle,
	onReview,
	isReading,
	disabled = false,
}: MailFolderSelectionListProps) => {
	const { t } = useTranslation("connectors");
	const contentId = useId();
	const [open, setOpen] = useState(true);
	if (
		folders.status === "signedOut" ||
		(folders.status === "ready" && folders.folders.length === 0)
	)
		return null;

	const loading = folders.status === "idle" || folders.status === "loading";
	const error = folders.error ?? folders.more?.error;

	return (
		<section
			aria-label={t("mail.subfolders")}
			className="border-border flex max-h-1/3 min-h-9 flex-col border-b"
		>
			<div className="flex min-h-9 shrink-0 flex-wrap items-center justify-between gap-x-2 px-3">
				<Button
					type="button"
					variant="ghost"
					size="sm"
					className="px-1 has-[>svg]:px-1"
					aria-expanded={open}
					aria-controls={contentId}
					onClick={() => setOpen((previous) => !previous)}
				>
					<ChevronDownIcon
						aria-hidden
						className={cn(!open && "-rotate-90 rtl:rotate-90")}
					/>
					{t("mail.subfolders")}
				</Button>
				{selected.size > 0 ? (
					<Button
						type="button"
						variant="outline"
						size="sm"
						className="h-7 text-xs shadow-none"
						disabled={disabled}
						aria-disabled={isReading || disabled}
						aria-busy={isReading}
						onClick={isReading ? undefined : onReview}
					>
						{isReading ? <Spinner aria-hidden /> : null}
						{t("mail.reviewFolders", { count: selected.size })}
					</Button>
				) : null}
			</div>
			<div
				id={contentId}
				hidden={!open}
				className="max-h-40 min-h-0 overflow-y-auto px-3 pb-1"
			>
				{loading ? (
					<output className="text-muted-foreground flex items-center gap-2 py-1 text-sm">
						<Spinner aria-hidden />
						{t("mail.loadingFolders")}
					</output>
				) : null}
				{folders.status === "ready" ? (
					<ul>
						{folders.folders.map((folder) => {
							const label = getMailFolderLabel(folder);
							return (
								<li
									key={folder.id}
									className="flex min-w-0 items-center gap-1 ps-1"
								>
									<Checkbox
										className="relative mx-1 after:absolute after:-inset-1"
										checked={selected.has(folder.id)}
										aria-label={t("mail.selectFolder", {
											folder: label,
										})}
										disabled={isReading}
										onCheckedChange={() => onToggle(folder)}
									/>
									<Button
										type="button"
										size="sm"
										variant="ghost"
										className="h-7 min-w-0 flex-1 justify-start gap-2 font-normal"
										title={label}
										aria-label={label}
										onClick={() => onBrowse(folder)}
									>
										<FolderIcon
											aria-hidden
											className="text-muted-foreground"
										/>
										<span className="truncate">
											{folder.name}
										</span>
									</Button>
								</li>
							);
						})}
					</ul>
				) : null}
				{folders.status === "error" ? (
					<Muted>{t("mail.subfoldersLoadError")}</Muted>
				) : null}
				{error ? (
					<Muted role="alert">
						{t(getConnectorErrorKey(error), {
							message: error.message,
						})}
					</Muted>
				) : null}
				{folders.status === "error" ? (
					<Button
						type="button"
						variant="outline"
						size="sm"
						onClick={folders.reload}
					>
						{t("common.retry")}
					</Button>
				) : null}
				{folders.more ? (
					<div className="flex flex-wrap items-center gap-2 py-1">
						<Muted>
							{t("mail.foldersIncomplete", {
								count: folders.folders.length,
							})}
						</Muted>
						<Button
							type="button"
							variant="outline"
							size="sm"
							disabled={folders.more.isLoading}
							onClick={folders.more.load}
						>
							{folders.more.isLoading ? (
								<Spinner aria-hidden />
							) : null}
							{t(
								folders.more.isLoading
									? "common.loadingMore"
									: "mail.showMoreFolders",
							)}
						</Button>
					</div>
				) : null}
			</div>
		</section>
	);
};
