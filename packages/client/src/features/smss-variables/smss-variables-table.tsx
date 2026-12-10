import { PlusIcon } from "lucide-react";
import { useState } from "react";
import {
	isSmssChangedError,
	type SmssChange,
	type SmssEntry,
	updateEngineSmssValues,
} from "@semoss/sdk";
import { Button } from "@semoss/ui/button";
import { Spinner } from "@semoss/ui/spinner";
import {
	Table,
	TableBody,
	TableCell,
	TableHead,
	TableHeader,
	TableRow,
} from "@semoss/ui/table";
import { toast } from "@semoss/ui/toast";
import { Muted } from "@semoss/ui/typography";
import { getErrorMessage } from "@semoss/utility/error";
import { SmssVariablesDialog } from "./smss-variables-dialog";
import {
	getSmssVariableRows,
	type SmssVariableRow,
	stageSmssChange,
	unstageSmssChange,
} from "./smss-variables-model";
import { SmssVariablesRow } from "./smss-variables-row";

/** The variable the dialog is open for: a row to edit, or null to add one */
interface DialogTarget {
	row: SmssVariableRow | null;
}

/** Props for {@link SmssVariablesTable}. */
export interface SmssVariablesTableProps {
	/** The engine whose smss this is */
	engineId: string;
	/** The variables the smss holds, in the order it holds them */
	entries: SmssEntry[];
	/** The hash the smss was read with, which a save sends back */
	smssHash: string;
	/** The staged changes, in the order they were made */
	changes: SmssChange[];
	/** Called with the staged changes each time they change */
	onChangesChange: (changes: SmssChange[]) => void;
	/**
	 * Whether to save in admin mode, where an admin can update any engine;
	 * outside it only the engine's owners can save
	 */
	admin: boolean;
	/** Called after a save, so the smss is read again */
	onSaved: () => void;
	/** Called when a save is refused because the smss changed since it was read */
	onConflict: () => void;
}

/**
 * Shows an engine's smss as a table of variables, one key and value a row, in
 * the order the smss holds them, and saves changes to some of them without
 * touching the rest of the text. Changes are staged first: each changed key
 * keeps its place, a new key goes at the end, and one save applies them all in
 * that order. Secrets show hidden and can only be replaced. The engine's own
 * id, name and type are locked, and a key the smss file holds cannot be removed
 * while a secret store keeps the values, since a save then leaves the file as
 * it is.
 */
export const SmssVariablesTable = ({
	engineId,
	entries,
	smssHash,
	changes,
	onChangesChange,
	admin,
	onSaved,
	onConflict,
}: SmssVariablesTableProps) => {
	const [dialogTarget, setDialogTarget] = useState<DialogTarget | null>(null);
	const [isSaving, setIsSaving] = useState(false);
	const rows = getSmssVariableRows(entries, changes);

	const stage = (change: SmssChange) => {
		onChangesChange(stageSmssChange(entries, changes, change));
	};

	const handleSave = async (): Promise<void> => {
		setIsSaving(true);
		try {
			await updateEngineSmssValues({
				engineId,
				changes,
				smssHash,
				admin,
			});
		} catch (e: unknown) {
			if (isSmssChangedError(e)) {
				onConflict();
			} else {
				toast.add({
					type: "error",
					title: getErrorMessage(
						e,
						"Could not save the SMSS variables",
					),
				});
			}
			return;
		} finally {
			setIsSaving(false);
		}
		toast.add({ type: "success", title: "Saved the SMSS variables" });
		onChangesChange([]);
		onSaved();
	};

	return (
		<div className="flex flex-col">
			<div className="border-input flex flex-wrap items-center gap-2 border-b px-4 py-2">
				<Muted className="flex-1">
					{changes.length > 0
						? `${changes.length} unsaved ${changes.length === 1 ? "change" : "changes"}`
						: "Each key and value of the SMSS, in the order it holds them. Secrets stay hidden, and the engine's own ID, name and type cannot change."}
				</Muted>
				<Button
					type="button"
					variant="outline"
					size="sm"
					disabled={isSaving}
					onClick={() => setDialogTarget({ row: null })}
					data-testid="smssVariables-add-btn"
				>
					<PlusIcon />
					Add Variable
				</Button>
				<Button
					type="button"
					variant="ghost"
					size="sm"
					disabled={isSaving || changes.length === 0}
					onClick={() => onChangesChange([])}
					data-testid="smssVariables-discard-btn"
				>
					Discard
				</Button>
				<Button
					type="button"
					size="sm"
					disabled={isSaving || changes.length === 0}
					onClick={() => {
						handleSave();
					}}
					data-testid="smssVariables-save-btn"
				>
					{isSaving ? <Spinner className="size-4" /> : null}
					{isSaving ? "Saving..." : "Save"}
				</Button>
			</div>
			<Table aria-label="SMSS Variables">
				<TableHeader>
					<TableRow>
						<TableHead className="w-1/3 pr-4 pl-4">Key</TableHead>
						<TableHead className="px-4">Value</TableHead>
						<TableHead className="px-4">Stored In</TableHead>
						<TableHead className="pr-4 pl-4">
							<span className="sr-only">Actions</span>
						</TableHead>
					</TableRow>
				</TableHeader>
				<TableBody>
					{rows.length > 0 ? (
						rows.map((row) => (
							<SmssVariablesRow
								key={row.key}
								row={row}
								disabled={isSaving}
								onEdit={() => setDialogTarget({ row })}
								onRemove={() =>
									stage({ key: row.key, remove: true })
								}
								onUndo={() =>
									onChangesChange(
										unstageSmssChange(changes, row.key),
									)
								}
							/>
						))
					) : (
						<TableRow>
							<TableCell colSpan={4} className="text-center">
								The SMSS has no variables
							</TableCell>
						</TableRow>
					)}
				</TableBody>
			</Table>
			{dialogTarget ? (
				<SmssVariablesDialog
					row={dialogTarget.row}
					rows={rows}
					onSubmit={(key, value) => {
						stage({ key, value });
						setDialogTarget(null);
					}}
					onClose={() => setDialogTarget(null)}
				/>
			) : null}
		</div>
	);
};
