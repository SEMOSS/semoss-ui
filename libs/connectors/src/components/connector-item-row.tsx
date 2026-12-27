import { LoaderCircleIcon } from "lucide-react";
import type { ReactNode } from "react";
import { Button } from "@semoss/ui/button";
import { Item, ItemActions } from "@semoss/ui/item";
import { cn } from "@semoss/ui/utils";
import type { ConnectorItemActions } from "./connector-item-actions";
import { ConnectorItemMenu } from "./connector-item-menu";
import { ConnectorItemQuickAction } from "./connector-item-quick-action";

/** Lays out a row's icon, text, and detail, whether or not it is a button. */
const ROW_CONTENT_CLASS =
	"flex h-auto min-w-0 flex-1 items-center justify-start gap-2 rounded-none p-0 text-start font-normal hover:bg-transparent dark:hover:bg-transparent";

/** Props for {@link ConnectorItemRow}. */
export interface ConnectorItemRowProps {
	/** Identifies the item, so focus can return to its row. */
	itemKey: string;
	/**
	 * The item's icon, drawn at the start of the row at its own size: a small
	 * glyph, or an avatar, which makes the row as tall as it is.
	 */
	icon: ReactNode;
	/** The item's name or subject. */
	title: string;
	/** A second line, such as the sender or the folder's size. */
	description?: string;
	/** A short detail at the end, such as a date, with a small icon before it when it has one. */
	meta?: ReactNode;
	/** Marks the item as new, as for unread mail. */
	isEmphasized?: boolean;
	/**
	 * Opens the item: enters a folder, or shows a message. Without it, the row
	 * is not a button.
	 */
	onOpen?: () => void;
	/**
	 * The open button's accessible name, when the visible text alone does not
	 * say what opening does.
	 */
	openLabel?: string;
	/** Whether the item is being saved. */
	isBusy?: boolean;
	/**
	 * What can be done with the item: one action as a button at the end of the
	 * row, and all of them on a right-click, as the file explorer does it.
	 */
	actions?: ConnectorItemActions | null;
}

/**
 * One item in a viewer's list: a file, an email, a message, or an event.
 */
export const ConnectorItemRow = ({
	itemKey,
	icon,
	title,
	description,
	meta,
	isEmphasized = false,
	onOpen,
	openLabel,
	isBusy = false,
	actions,
}: ConnectorItemRowProps) => {
	// a held item's row is filled, and muted grey drops below 4.5:1 on that fill
	const isHeld = !!actions?.savedLabel;
	const detailColor = isHeld ? "text-foreground/75" : "text-muted-foreground";
	// spans only: the text sits inside a button, which cannot hold paragraphs.
	// Center the icon and metadata against the whole text stack so dates and
	// the trailing action share a centerline in both one- and two-line rows.
	const content = (
		<>
			<span className="text-muted-foreground flex min-h-4 min-w-4 shrink-0 items-center justify-center">
				{icon}
			</span>
			<span className="flex min-w-0 flex-1 flex-col gap-0.5">
				<span className="flex min-w-0 items-center gap-2">
					{isEmphasized ? (
						// the open label says the item is unread; the dot and the
						// weight say it on screen
						<span
							aria-hidden
							className="bg-info size-2 shrink-0 rounded-full"
						/>
					) : null}
					<span
						className={cn(
							"text-foreground min-w-0 flex-1 truncate text-sm",
							isEmphasized && "font-medium",
						)}
						title={title}
					>
						{title}
					</span>
				</span>
				{description ? (
					<span
						className={cn("truncate text-xs", detailColor)}
						title={description}
					>
						{description}
					</span>
				) : null}
			</span>
			{meta ? (
				<span
					className={cn(
						"flex shrink-0 items-center gap-1 text-end text-xs tabular-nums",
						detailColor,
					)}
				>
					{meta}
				</span>
			) : null}
		</>
	);

	return (
		<ConnectorItemMenu actions={actions}>
			<li
				className="border-border border-b px-1.5 py-0.5 last:border-b-0"
				aria-busy={isBusy || undefined}
			>
				<Item
					size="xs"
					className={cn(
						"focus-within:bg-accent hover:bg-accent/60 min-w-0 flex-nowrap gap-1 pe-2",
						isEmphasized && "bg-accent/30",
						// stronger than the hover and unread tints, and kept under the pointer
						isHeld &&
							"bg-muted focus-within:bg-muted hover:bg-muted",
					)}
				>
					{onOpen ? (
						<Button
							variant="ghost"
							className={ROW_CONTENT_CLASS}
							aria-label={openLabel}
							data-item-key={itemKey}
							onClick={onOpen}
						>
							{content}
						</Button>
					) : (
						<div className={ROW_CONTENT_CLASS}>{content}</div>
					)}
					{isBusy && !actions?.onAddToContext && !actions?.onSave ? (
						<ItemActions className="size-8 shrink-0 justify-center">
							<LoaderCircleIcon
								aria-hidden
								className="text-muted-foreground size-4 motion-safe:animate-spin"
							/>
						</ItemActions>
					) : null}
					{actions ? (
						<ConnectorItemQuickAction actions={actions} />
					) : null}
				</Item>
			</li>
		</ConnectorItemMenu>
	);
};
