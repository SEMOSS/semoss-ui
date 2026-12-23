import {
	Copy,
	Eye,
	MoreVertical,
	Pencil,
	Sparkles,
	Trash2,
} from "lucide-react";
import { observer } from "mobx-react-lite";
import { useState } from "react";
import { ActionMessages, useBlocks, type Variable } from "@semoss/renderer";
import { Button } from "@semoss/ui/button";
import {
	Dialog,
	DialogContent,
	DialogFooter,
	DialogHeader,
	DialogTitle,
} from "@semoss/ui/dialog";
import {
	DropdownMenu,
	DropdownMenuContent,
	DropdownMenuItem,
	DropdownMenuTrigger,
} from "@semoss/ui/dropdown-menu";
import { Popover, PopoverContent, PopoverTrigger } from "@semoss/ui/popover";
import { toast } from "@semoss/ui/toast";
import { Tooltip, TooltipContent, TooltipTrigger } from "@semoss/ui/tooltip";
import { useWorkspace } from "@/hooks";
import { suggestVariableRenames } from "../blocks-workspace/utils";
import { AddVariablePopover } from "./add-variable-popover";
import { RenameVariableDialog } from "./rename-variable-dialog";
import {
	type EnginesByType,
	formatVariableInlineValue,
	VariableIcon,
} from "./variable-icon";
import { VariablePreview } from "./variable-preview";

interface NotebookTokenProps {
	/** Id of the variable */
	id: string;
	/** Variable Value */
	variable: Variable;
	/** Engines loaded in root variable menu */
	engines: EnginesByType;
}

export const NotebookVariable = observer((props: NotebookTokenProps) => {
	const { id, variable, engines } = props;
	const { state } = useBlocks();

	const { workspace } = useWorkspace();

	const [isRenameDialogOpen, setIsRenameDialogOpen] = useState(false);
	const [isEditPopoverOpen, setIsEditPopoverOpen] = useState(false);
	const [isMenuOpen, setIsMenuOpen] = useState(false);

	// Auto-rename state
	const [isAutoRenameModalOpen, setIsAutoRenameModalOpen] = useState(false);
	const [isDeleteModalOpen, setIsDeleteModalOpen] = useState(false);
	const [suggestedNewName, setSuggestedNewName] = useState<string>("");
	const [suggestedNewNameRecords, setSuggestedNewNameRecords] = useState<
		Record<string, string>
	>({});
	const [isProcessing, setIsProcessing] = useState(false);

	/**
	 * Handle auto-rename for this specific variable
	 */
	const handleAutoRename = async () => {
		setIsProcessing(true);
		try {
			const changes = await suggestVariableRenames(
				state,
				workspace.agentModelEngine,
				id,
			);
			if (
				typeof changes === "object" &&
				changes !== null &&
				changes[id]
			) {
				setSuggestedNewNameRecords(changes);
				setSuggestedNewName(changes[id]);
				setIsAutoRenameModalOpen(true);
			} else {
				toast.add({
					title: "No suggestion available for this variable",
					type: "warning",
				});
			}
		} catch (error) {
			console.error("Error getting suggested changes:", error);
			toast.add({
				title: "Failed to get variable name suggestion",
				type: "error",
			});
		} finally {
			setIsProcessing(false);
		}
	};

	/**
	 * Simple Python variable name validation
	 */
	const isValidPythonVariableName = (name: string): boolean => {
		if (!/^[a-zA-Z_]/.test(name)) return false;
		if (!/^[a-zA-Z0-9_]+$/.test(name)) return false;
		if (name.length === 0) return false;
		return true;
	};

	/**
	 * Apply the suggested rename
	 */
	const handleApplyRename = async () => {
		if (!suggestedNewName) return;

		if (!isValidPythonVariableName(suggestedNewName)) {
			toast.add({
				title: `Invalid variable name: ${suggestedNewName}. Must start with letter/underscore and contain only letters, numbers, and underscores.`,
				type: "error",
			});
			return;
		}

		setIsProcessing(true);

		try {
			const out = JSON.parse(JSON.stringify(state.notebooks));

			const placeholderRegex = /{{\s*([^{}\s]+)\s*}}/g;

			Object.keys(out).forEach((topKey) => {
				const obj = out[topKey];
				if (!obj || !Array.isArray(obj.cells)) return;
				const qID = obj.id;

				obj.cells.forEach((cell) => {
					if (!cell) return;
					const params = cell.parameters || {};

					if (
						cell.widget === "code" &&
						typeof params.code === "string"
					) {
						params.code = params.code.replace(
							placeholderRegex,
							(match, varName) => {
								if (
									Object.hasOwn(
										suggestedNewNameRecords,
										varName,
									)
								) {
									return `{{${suggestedNewNameRecords[varName]}}}`;
								}
								return match;
							},
						);
					}

					if (
						cell.widget === "query-import" &&
						typeof params.selectQuery === "string"
					) {
						params.selectQuery = params.selectQuery.replace(
							placeholderRegex,
							(match, varName) => {
								if (
									Object.hasOwn(
										suggestedNewNameRecords,
										varName,
									)
								) {
									return `{{${suggestedNewNameRecords[varName]}}}`;
								}
								return match;
							},
						);
					}

					state.dispatch({
						message: ActionMessages.UPDATE_CELL,
						payload: {
							cellId: cell.id,
							queryId: qID,
							path:
								cell.widget === "code"
									? "parameters.code"
									: "parameters.selectQuery",
							value:
								cell.widget === "code"
									? params.code
									: params.selectQuery,
						},
					});
				});
			});
			const success = await state.dispatch({
				message: ActionMessages.RENAME_VARIABLE,
				payload: {
					id: id,
					alias: suggestedNewName,
				},
			});

			if (success) {
				toast.add({
					title: `Successfully renamed variable ${id} to ${suggestedNewName}`,
					type: "success",
				});
				setIsAutoRenameModalOpen(false);
				setSuggestedNewName("");
			} else {
				toast.add({
					title: `Failed to rename variable ${id}`,
					type: "error",
				});
			}
		} catch (error) {
			console.error("Error applying rename:", error);
			toast.add({
				title: "Error applying variable rename",
				type: "error",
			});
		} finally {
			setIsProcessing(false);
		}
	};

	/**
	 * Copys the alias to use in notebook
	 * @param alias
	 */
	const copyAlias = (alias: string) => {
		try {
			navigator.clipboard.writeText(`{{${alias}}}`);
			toast.add({
				title: "Successfully copied to clipboard",
				type: "success",
			});
		} catch (e) {
			toast.add({ title: e.message, type: "error" });
		}
	};

	const constantValueDisplay = formatVariableInlineValue(variable, engines);

	return (
		<>
			<li
				key={id}
				className="group/var focus-within:bg-muted hover:bg-muted mx-1 flex min-h-7 items-center justify-between gap-2 rounded-md py-1 pr-2 pl-6 transition-colors"
			>
				{/* Left: variable info */}
				<Tooltip>
					<TooltipTrigger
						delay={500}
						render={
							<Button
								variant="ghost"
								size="sm"
								type="button"
								className="h-auto min-w-0 flex-1 justify-start gap-2 p-0 text-left hover:bg-transparent"
								onClick={() => {
									setIsRenameDialogOpen(true);
								}}
								data-testid={"notebook-variable-rename-trigger"}
							/>
						}
					>
						<VariableIcon
							variable={variable}
							engines={engines}
							className="size-4"
						/>
						<span className="text-foreground block min-w-0 flex-shrink truncate text-sm font-normal">
							{id}
						</span>
						{constantValueDisplay !== null && (
							<span
								className="text-muted-foreground block min-w-0 flex-shrink-[2] truncate font-mono text-xs"
								title={constantValueDisplay}
							>
								= {constantValueDisplay}
							</span>
						)}
					</TooltipTrigger>
					<TooltipContent>{`Rename variable ${id}`}</TooltipContent>
				</Tooltip>

				{/* Right: actions (hidden until hover/focus) */}
				<div
					className="flex shrink-0 items-center transition-opacity group-focus-within/var:opacity-100 group-hover/var:opacity-100 data-[menu-open=true]:opacity-100 [@media(hover:hover)]:opacity-0"
					data-menu-open={isMenuOpen}
				>
					<Popover>
						<Tooltip>
							<TooltipTrigger
								render={
									<PopoverTrigger
										render={
											<Button
												variant="ghost"
												size="icon-sm"
												className="size-7"
												aria-label={`Preview variable ${id}`}
											/>
										}
									/>
								}
							>
								<Eye aria-hidden className="size-3.5" />
							</TooltipTrigger>
							<TooltipContent>Preview variable</TooltipContent>
						</Tooltip>
						<PopoverContent
							side="right"
							align="start"
							className="w-auto max-w-[calc(100vw-2rem)] overflow-auto p-0"
							aria-label={`Preview variable ${id}`}
						>
							<VariablePreview
								variable={variable}
								id={id}
								engines={engines}
							/>
						</PopoverContent>
					</Popover>
					<Tooltip>
						<TooltipTrigger
							render={
								<Button
									type="button"
									variant="ghost"
									size="icon-sm"
									className="text-muted-foreground hover:text-foreground size-7"
									aria-label={`Copy variable ${id}`}
									onClick={() => copyAlias(id)}
									data-testid="notebook-variable-copy-btn"
								/>
							}
						>
							<Copy aria-hidden className="size-3.5" />
						</TooltipTrigger>
						<TooltipContent>Copy variable</TooltipContent>
					</Tooltip>

					<DropdownMenu onOpenChange={setIsMenuOpen}>
						<Tooltip>
							<TooltipTrigger
								render={
									<DropdownMenuTrigger
										render={
											<Button
												variant="ghost"
												size="icon-sm"
												aria-label={`Actions for variable ${id}`}
												type="button"
												className="text-muted-foreground hover:text-foreground flex h-7 w-7 items-center justify-center"
												data-testid={
													"notebook-variable-more-btn"
												}
											/>
										}
									/>
								}
							>
								<MoreVertical className="size-3.5" />
							</TooltipTrigger>
							<TooltipContent
								sideOffset={4}
								className="max-w-xs break-words"
							>{`Actions for variable ${id}`}</TooltipContent>
						</Tooltip>
						<DropdownMenuContent
							align="end"
							data-testid={"notebook-variable-menu"}
						>
							<DropdownMenuItem
								onClick={() => {
									setIsEditPopoverOpen(true);
								}}
								data-testid={"notebook-variable-edit-menuitem"}
							>
								<Pencil className="size-4" />
								Edit
							</DropdownMenuItem>
							<DropdownMenuItem
								onClick={() => {
									handleAutoRename();
								}}
								disabled={
									isProcessing || !workspace.agentModelEngine
								}
								data-testid={
									"notebook-variable-auto-rename-menuitem"
								}
							>
								<Sparkles className="size-4" />
								{isProcessing ? "Processing..." : "Auto Rename"}
							</DropdownMenuItem>
							<DropdownMenuItem
								onClick={() => {
									setIsDeleteModalOpen(true);
								}}
								data-testid={
									"notebook-variable-delete-menuitem"
								}
							>
								<Trash2 className="size-4" />
								Delete
							</DropdownMenuItem>
						</DropdownMenuContent>
					</DropdownMenu>
				</div>
			</li>

			<RenameVariableDialog
				open={isRenameDialogOpen}
				onOpenChange={setIsRenameDialogOpen}
				currentName={id}
			/>

			{/* Delete confirmation dialog */}
			<Dialog
				open={isDeleteModalOpen}
				onOpenChange={(o) => !o && setIsDeleteModalOpen(false)}
			>
				<DialogContent aria-describedby={undefined}>
					<DialogHeader>
						<DialogTitle className="text-base leading-6 font-medium">
							Delete Selected Item?
						</DialogTitle>
					</DialogHeader>
					<p className="text-sm">
						You will permanently remove the item from your
						workspace.
					</p>
					<DialogFooter>
						<Button
							variant="outline"
							onClick={() => setIsDeleteModalOpen(false)}
							data-testid={"notebook-variable-delete-cancel-btn"}
						>
							Cancel
						</Button>
						<Button
							variant="destructive"
							onClick={() => {
								state.dispatch({
									message: ActionMessages.DELETE_VARIABLE,
									payload: {
										id: id,
									},
								});
								toast.add({
									title: `Successfully deleted ${id}, please be aware this likely will affect your data notebook.`,
									type: "warning",
								});
								setIsDeleteModalOpen(false);
							}}
							data-testid={"notebook-variable-delete-confirm-btn"}
						>
							Delete
						</Button>
					</DialogFooter>
				</DialogContent>
			</Dialog>

			{/* Auto-rename dialog */}
			<Dialog
				open={isAutoRenameModalOpen}
				onOpenChange={(o) => !o && setIsAutoRenameModalOpen(false)}
			>
				<DialogContent aria-describedby={undefined}>
					<DialogHeader>
						<DialogTitle className="text-base leading-6 font-medium">
							Suggested Variable Name Change
						</DialogTitle>
					</DialogHeader>
					<p className="text-muted-foreground text-sm">
						Review the suggested variable name change for "{id}".
					</p>
					<div className="flex flex-col gap-2">
						<div>
							<span className="text-muted-foreground text-sm">
								Current name:
							</span>
							<p className="font-semibold">{id}</p>
						</div>
						<div>
							<span className="text-muted-foreground text-sm">
								Suggested name:
							</span>
							<p className="text-primary font-semibold">
								{suggestedNewName}
							</p>
						</div>
					</div>
					<DialogFooter>
						<Button
							variant="outline"
							onClick={() => setIsAutoRenameModalOpen(false)}
							disabled={isProcessing}
						>
							Cancel
						</Button>
						<Button
							onClick={handleApplyRename}
							disabled={isProcessing || !suggestedNewName}
						>
							{isProcessing ? "Applying..." : "Apply Change"}
						</Button>
					</DialogFooter>
				</DialogContent>
			</Dialog>

			{/* Edit variable popover/sheet */}
			{isEditPopoverOpen && (
				<AddVariablePopover
					variable={{ ...variable, id: id }}
					open={isEditPopoverOpen}
					anchorEl={null}
					onClose={() => {
						setIsEditPopoverOpen(false);
					}}
					engines={engines}
				/>
			)}
		</>
	);
});
