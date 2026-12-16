import { LockIcon, PencilIcon, Trash2Icon, Undo2Icon } from "lucide-react";
import { Badge } from "@semoss/ui/badge";
import { Button } from "@semoss/ui/button";
import { TableCell, TableRow } from "@semoss/ui/table";
import { Tooltip, TooltipContent, TooltipTrigger } from "@semoss/ui/tooltip";
import { Muted } from "@semoss/ui/typography";
import { cn } from "@semoss/ui/utils";
import type { SmssVariableRow } from "./smss-variables-model";
import { SmssVariablesValue } from "./smss-variables-value";

const STATUS_BADGES = {
	ADDED: { label: "New", variant: "default" },
	CHANGED: { label: "Changed", variant: "secondary" },
	REMOVED: { label: "Removed", variant: "destructive" },
} as const;

/** Props for {@link SmssVariablesRow}. */
export interface SmssVariablesRowProps {
	/** The variable and its staged change */
	row: SmssVariableRow;
	/** Whether the actions are off, such as while a save runs */
	disabled: boolean;
	/** Called to open the dialog that gives the variable a new value */
	onEdit: () => void;
	/** Called to stage the variable's removal */
	onRemove: () => void;
	/** Called to take away the variable's staged change */
	onUndo: () => void;
}

/**
 * One variable of the smss variables table: its key with what the staged
 * change does to it, its value, where the value is kept, and the actions it
 * allows. The engine's own id, name and type cannot change, so they show a
 * lock instead of actions.
 */
export const SmssVariablesRow = ({
	row,
	disabled,
	onEdit,
	onRemove,
	onUndo,
}: SmssVariablesRowProps) => {
	const { key, entry, value, hasNewValue, status } = row;
	const isRemoved = status === "REMOVED";
	const isLocked = entry?.locked === true;
	const canRemove = entry === null || entry.removable;
	const badge = status === "UNCHANGED" ? null : STATUS_BADGES[status];

	return (
		<TableRow data-testid={`smssVariables-row-${key}`}>
			<TableCell className="pr-4 pl-4 align-top whitespace-normal">
				<div className="flex flex-wrap items-center gap-2">
					<span
						className={cn(
							"font-mono text-xs break-all",
							isRemoved && "text-muted-foreground line-through",
						)}
					>
						{key}
					</span>
					{badge ? (
						<Badge variant={badge.variant}>{badge.label}</Badge>
					) : null}
				</div>
			</TableCell>
			<TableCell className="px-4 align-top whitespace-normal">
				<SmssVariablesValue
					isSecret={entry?.secret === true}
					value={value}
					hasNewValue={hasNewValue}
					isRemoved={isRemoved}
				/>
			</TableCell>
			<TableCell className="px-4 align-top">
				{entry ? (
					<Badge variant="outline">
						{entry.storedIn === "SECRET_STORE"
							? "Secret Store"
							: "File"}
					</Badge>
				) : (
					<Muted>Not saved yet</Muted>
				)}
			</TableCell>
			<TableCell className="pr-4 pl-4 align-top">
				{isLocked ? (
					<span className="text-muted-foreground flex items-center justify-end gap-1 text-xs">
						<LockIcon className="size-3" aria-hidden="true" />
						Locked
					</span>
				) : (
					<div className="flex items-center justify-end gap-1">
						{isRemoved ? null : (
							<Button
								type="button"
								variant="ghost"
								size="icon-sm"
								aria-label={`Edit ${key}`}
								disabled={disabled}
								onClick={onEdit}
							>
								<PencilIcon />
							</Button>
						)}
						{status === "CHANGED" || isRemoved ? (
							<Button
								type="button"
								variant="ghost"
								size="icon-sm"
								aria-label={`Undo the change to ${key}`}
								disabled={disabled}
								onClick={onUndo}
							>
								<Undo2Icon />
							</Button>
						) : (
							<Tooltip>
								<TooltipTrigger
									render={
										<span
											className="inline-flex"
											tabIndex={canRemove ? undefined : 0}
										/>
									}
								>
									<Button
										type="button"
										variant="ghost"
										size="icon-sm"
										aria-label={`Remove ${key}`}
										disabled={disabled || !canRemove}
										onClick={onRemove}
									>
										<Trash2Icon />
									</Button>
								</TooltipTrigger>
								<TooltipContent>
									{canRemove
										? "Remove"
										: "A secret store keeps this engine's values, so the keys the SMSS file holds stay"}
								</TooltipContent>
							</Tooltip>
						)}
					</div>
				)}
			</TableCell>
		</TableRow>
	);
};
