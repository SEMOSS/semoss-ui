import { observer } from "mobx-react-lite";
import { useEffect, useId, useMemo, useState } from "react";
import { ActionMessages, useBlocks } from "@semoss/renderer";
import { Button } from "@semoss/ui/button";
import {
	Dialog,
	DialogContent,
	DialogFooter,
	DialogHeader,
	DialogTitle,
} from "@semoss/ui/dialog";
import { Input } from "@semoss/ui/input";
import { Label } from "@semoss/ui/label";
import { toast } from "@semoss/ui/toast";
import {
	countAffectedSources,
	findVariableReferences,
	noLigatureStyle,
	rewriteVariableReferences,
} from "./variable-references";

interface RenameVariableDialogProps {
	open: boolean;
	onOpenChange: (open: boolean) => void;
	/** The current variable alias being renamed. */
	currentName: string;
	/** Optional callback fired after a successful rename. */
	onRenamed?: (newName: string) => void;
}

// SEMOSS only forbids `.` (used for dotted refs like {{name.path}}) and
// duplicates in the variable store. Cell-derived defaults often contain
// hyphens, so we allow letters / digits / underscore / hyphen.
const isValidVariableName = (value: string) => /^[a-zA-Z0-9_-]+$/.test(value);

/**
 * Shared dialog for renaming a notebook variable.
 *
 * Searches the whole app for `{{variableName}}` (and dotted forms like
 * `{{name.foo}}`) references — across every cell's parameter tree AND every
 * UI block's `data` + `listeners` — and previews each hit with source / path /
 * snippet. On confirm, rewrites each match in place and dispatches
 * `RENAME_VARIABLE`. mobx propagates the rename to every observer (cell
 * headers, variables panel, etc.) automatically.
 */
export const RenameVariableDialog = observer(
	({
		open,
		onOpenChange,
		currentName,
		onRenamed,
	}: RenameVariableDialogProps) => {
		const { state } = useBlocks();
		const inputId = useId();
		const [renameValue, setRenameValue] = useState(currentName);
		const [renameError, setRenameError] = useState<string | null>(null);

		useEffect(() => {
			if (open) {
				setRenameValue(currentName);
				setRenameError(null);
			}
		}, [open, currentName]);

		const affectedRefs = useMemo(
			() => (open ? findVariableReferences(state, currentName) : []),
			[open, currentName, state],
		);

		const affectedSourceCount = useMemo(
			() => countAffectedSources(affectedRefs),
			[affectedRefs],
		);

		const handleRename = async () => {
			const oldName = currentName;
			const newName = renameValue.trim();
			if (!oldName) return;
			if (!newName) {
				setRenameError("Name cannot be empty.");
				return;
			}
			if (newName === oldName) {
				onOpenChange(false);
				return;
			}
			if (!isValidVariableName(newName)) {
				setRenameError(
					"Only letters, numbers, underscores, and hyphens are allowed.",
				);
				return;
			}

			rewriteVariableReferences(state, oldName, newName, affectedRefs);

			const success = await state.dispatch({
				message: ActionMessages.RENAME_VARIABLE,
				payload: {
					id: oldName,
					alias: newName,
				},
			});

			if (success) {
				toast.add({
					title: `Renamed ${oldName} → ${newName}. Remember to save your app.`,
					type: "success",
				});
				onRenamed?.(newName);
				onOpenChange(false);
			} else {
				setRenameError(
					"Couldn't rename — the name may already be in use.",
				);
			}
		};

		return (
			<Dialog open={open} onOpenChange={(o) => !o && onOpenChange(false)}>
				<DialogContent
					aria-describedby={undefined}
					className="w-[calc(100vw-2rem)] max-w-[42rem] overflow-hidden sm:max-w-[42rem]"
				>
					<DialogHeader>
						<DialogTitle className="text-base leading-6 font-medium">
							Rename variable
						</DialogTitle>
					</DialogHeader>
					<div className="flex min-w-0 flex-col gap-3">
						<div className="flex flex-col gap-1.5">
							<Label htmlFor={inputId}>New name</Label>
							<Input
								id={inputId}
								value={renameValue}
								autoFocus
								placeholder="my_variable"
								onChange={(e) => {
									setRenameValue(e.target.value);
									if (renameError) setRenameError(null);
								}}
								onKeyDown={(e) => {
									if (e.key === "Enter") {
										e.preventDefault();
										handleRename();
									}
								}}
							/>
							{renameError && (
								<span className="text-destructive text-xs">
									{renameError}
								</span>
							)}
							<span className="text-muted-foreground text-xs">
								Letters, numbers, underscores, and hyphens only.
							</span>
						</div>
						{currentName &&
							(affectedRefs.length > 0 ? (
								<div className="border-border bg-muted/30 rounded-md border px-3 py-2">
									<div className="text-xs font-medium">
										{affectedRefs.length}{" "}
										{affectedRefs.length === 1
											? "reference"
											: "references"}{" "}
										across {affectedSourceCount}{" "}
										{affectedSourceCount === 1
											? "location"
											: "locations"}{" "}
										to{" "}
										<span
											className="font-mono"
											style={noLigatureStyle}
										>
											{`{{${currentName}}}`}
										</span>
										:
									</div>
									<ul className="mt-1.5 flex max-h-48 min-w-0 flex-col gap-1 overflow-y-auto text-xs">
										{affectedRefs.map((hit) => (
											<li
												key={hit.key}
												className="border-border/60 bg-background flex min-w-0 flex-col gap-0.5 rounded border px-2 py-1.5"
											>
												<div className="flex min-w-0 items-center gap-1.5">
													<span className="bg-primary/10 text-primary inline-flex items-center rounded px-1 py-0.5 text-[11px] font-medium tracking-wider uppercase">
														{hit.kind}
													</span>
													<span
														className="font-mono font-medium"
														style={noLigatureStyle}
													>
														{hit.sourceLabel}
													</span>
													<span className="bg-muted text-muted-foreground inline-flex items-center rounded px-1 py-0.5 text-[11px] font-medium tracking-wider uppercase">
														{hit.widget}
													</span>
													<span
														className="text-muted-foreground truncate font-mono text-[11px]"
														style={noLigatureStyle}
													>
														{hit.pathLabel}
													</span>
												</div>
												<code
													className="text-muted-foreground block overflow-hidden font-mono text-[11px] text-ellipsis whitespace-nowrap"
													style={noLigatureStyle}
												>
													{hit.snippet}
												</code>
											</li>
										))}
									</ul>
								</div>
							) : (
								<span className="text-muted-foreground text-xs">
									No other references to{" "}
									<span className="font-mono">
										{`{{${currentName}}}`}
									</span>{" "}
									found.
								</span>
							))}
					</div>
					<DialogFooter>
						<Button
							variant="secondary"
							onClick={() => onOpenChange(false)}
						>
							Cancel
						</Button>
						<Button onClick={handleRename}>
							{affectedRefs.length > 0
								? `Rename & update ${affectedSourceCount} ${affectedSourceCount === 1 ? "location" : "locations"}`
								: "Rename"}
						</Button>
					</DialogFooter>
				</DialogContent>
			</Dialog>
		);
	},
);
