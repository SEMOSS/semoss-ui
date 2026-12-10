import {
	LockIcon,
	RefreshCwIcon,
	UnlockIcon,
	WrapTextIcon,
} from "lucide-react";
import {
	Suspense,
	useCallback,
	useEffect,
	useMemo,
	useRef,
	useState,
} from "react";
import {
	isSmssChangedError,
	readSmssEntries,
	type SmssChange,
} from "@semoss/sdk";
import { usePixel } from "@semoss/sdk/react";
import type { monaco } from "@semoss/shared";
import { Alert, AlertDescription, AlertTitle } from "@semoss/ui/alert";
import { Button } from "@semoss/ui/button";
import { CodeEditor } from "@semoss/ui/code-editor";
import {
	ContextMenu,
	ContextMenuContent,
	ContextMenuItem,
	ContextMenuSeparator,
	ContextMenuShortcut,
	ContextMenuTrigger,
} from "@semoss/ui/context-menu";
import {
	Dialog,
	DialogContent,
	DialogDescription,
	DialogFooter,
	DialogHeader,
	DialogTitle,
} from "@semoss/ui/dialog";
import { Label } from "@semoss/ui/label";
import { Spinner } from "@semoss/ui/spinner";
import { toast } from "@semoss/ui/toast";
import { Toggle } from "@semoss/ui/toggle";
import { ToggleGroup, ToggleGroupItem } from "@semoss/ui/toggle-group";
import { Tooltip, TooltipContent, TooltipTrigger } from "@semoss/ui/tooltip";
import { Muted } from "@semoss/ui/typography";
import {
	updateDatabaseSmssProperties,
	updateProjectSmssProperties,
} from "@/api";
import { SmssVariablesTable } from "@/features/smss-variables/smss-variables-table";
import { useSettings } from "@/hooks";
import type { ALL_TYPES } from "@/types";

/** Pinned so the measured height and the rendered lines cannot drift apart. */
const EDITOR_LINE_HEIGHT = 18;
const MIN_EDITOR_HEIGHT = 240;
const MAX_EDITOR_HEIGHT = 720;

const clampEditorHeight = (height: number) =>
	Math.min(MAX_EDITOR_HEIGHT, Math.max(MIN_EDITOR_HEIGHT, height));

// The menu below replaces Monaco's own, so the shortcut hints are ours to
// label. Monaco keys replace off alt on a mac and off h everywhere else.
const IS_MAC =
	typeof navigator !== "undefined" && navigator.userAgent.includes("Mac");
const MODIFIER_KEY = IS_MAC ? "Cmd" : "Ctrl";
const REPLACE_SHORTCUT = IS_MAC ? "Cmd+Alt+F" : "Ctrl+H";

/** What reading an engine's or project's SMSS returns. */
interface SmssCopy {
	/** The SMSS text, with its secrets masked */
	smss: string;
	/** The hash of the SMSS as it was read, which a save sends back */
	smssHash: string;
	/** The SMSS values in the order it holds them, read with readSmssEntries */
	entries?: unknown;
}

/**
 * How the SMSS is shown: as its text in an editor, or as a table of its
 * variables, which only engines offer.
 */
type SmssView = "TEXT" | "VARIABLES";

interface UpdateSMSSFormProps {
	/**
	 * Type of setting
	 */
	type: ALL_TYPES;

	/**
	 * Id of the setting
	 */
	id: string;
}

export const UpdateSMSS: React.FC<UpdateSMSSFormProps> = ({ type, id }) => {
	const { adminMode } = useSettings();

	const [value, setValue] = useState("");
	const [readOnly, setReadOnly] = useState(true);
	const [wordWrap, setWordWrap] = useState(false);
	const [contentHeight, setContentHeight] = useState<number | null>(null);
	const [hasConflict, setHasConflict] = useState(false);
	const [isConfirmingLoadLatest, setIsConfirmingLoadLatest] = useState(false);
	const [view, setView] = useState<SmssView>("TEXT");
	const [variableChanges, setVariableChanges] = useState<SmssChange[]>([]);
	const editorRef = useRef<monaco.editor.IStandaloneCodeEditor | null>(null);

	const isEngine =
		type === "DATABASE" ||
		type === "STORAGE" ||
		type === "MODEL" ||
		type === "VECTOR" ||
		type === "GUARDRAIL" ||
		type === "FUNCTION";

	const getSMSS = usePixel<SmssCopy | undefined>(
		isEngine
			? adminMode
				? `AdminGetEngineSMSS(engine=['${id}'])`
				: `GetEngineSMSS(engine=['${id}'])`
			: type === "PROJECT"
				? adminMode
					? `AdminGetProjectSMSS(project=['${id}'])`
					: `GetProjectSMSS(project=['${id}'])`
				: "",
	);

	useEffect(() => {
		if (getSMSS.status !== "SUCCESS" || !getSMSS.data) {
			return;
		}

		setValue(getSMSS.data.smss);
	}, [getSMSS.status, getSMSS.data]);

	const savedSmss =
		getSMSS.status === "SUCCESS" ? getSMSS.data?.smss : undefined;
	const hasUnsavedEdits = savedSmss !== undefined && value !== savedSmss;
	const hasUnsavedChanges = hasUnsavedEdits || variableChanges.length > 0;
	const smssEntries = useMemo(
		() =>
			readSmssEntries(
				getSMSS.status === "SUCCESS"
					? getSMSS.data?.entries
					: undefined,
			),
		[getSMSS.status, getSMSS.data],
	);

	// Sizes the loading and error placeholders, and the editor until it reports
	// what it actually laid out. Counts logical lines, so it undercounts once
	// word wrap splits them - the mounted editor corrects that.
	const estimatedHeight = useMemo(() => {
		const lineCount = Math.max(1, value.split(/\r?\n/).length);
		// Must match the lineHeight passed to Monaco below, or the container is
		// sized for taller lines than are rendered and the difference shows up as
		// blank space under the last line.
		const LINE_HEIGHT = EDITOR_LINE_HEIGHT;
		// Room for the horizontal scrollbar.
		const BASE_PADDING = 24;

		return clampEditorHeight(lineCount * LINE_HEIGHT + BASE_PADDING);
	}, [value]);

	const editorHeight = `${clampEditorHeight(contentHeight ?? estimatedHeight)}px`;

	// Word wrap turns one long property - INIT_MODEL_ENGINE especially - into
	// several visual lines, so the container has to follow what Monaco laid out
	// or the wrapped text hides behind a vertical scrollbar. Monaco's content
	// height already accounts for the horizontal scrollbar when there is one.
	const handleEditorMount = useCallback(
		(editor: monaco.editor.IStandaloneCodeEditor) => {
			editorRef.current = editor;

			const syncContentHeight = () => {
				setContentHeight(editor.getContentHeight());
			};

			syncContentHeight();
			editor.onDidContentSizeChange(syncContentHeight);
		},
		[],
	);

	/**
	 * Radix hands focus back to the trigger as the menu closes, so the editor
	 * has to be refocused a tick later or the command lands on a blurred
	 * editor and the cursor position is lost.
	 */
	const withEditor = (
		run: (editor: monaco.editor.IStandaloneCodeEditor) => void,
	) => {
		window.setTimeout(() => {
			const editor = editorRef.current;
			if (!editor) {
				return;
			}

			editor.focus();
			run(editor);
		}, 0);
	};

	/**
	 * What cut and copy act on: the selection, or the whole line - its newline
	 * included - when there is no selection, the way an editor is expected to
	 * behave. Both share the range so a cut always removes exactly what it put
	 * on the clipboard.
	 */
	const getCopyRange = (
		editor: monaco.editor.IStandaloneCodeEditor,
	): monaco.IRange | null => {
		const model = editor.getModel();
		const selection = editor.getSelection();
		if (!model || !selection) {
			return null;
		}
		if (!selection.isEmpty()) {
			return selection;
		}

		const line = selection.startLineNumber;
		const isLastLine = line >= model.getLineCount();
		return {
			startLineNumber: line,
			startColumn: 1,
			endLineNumber: isLastLine ? line : line + 1,
			endColumn: isLastLine ? model.getLineMaxColumn(line) : 1,
		};
	};

	const copySelection = (cut: boolean) => {
		withEditor(async (editor) => {
			const model = editor.getModel();
			const range = getCopyRange(editor);
			if (!model || !range) {
				return;
			}

			const text = model.getValueInRange(range);
			if (!text) {
				return;
			}

			try {
				await navigator.clipboard.writeText(text);
			} catch {
				toast.add({
					type: "error",
					title: "The browser blocked clipboard access",
				});
				return;
			}

			if (cut) {
				editor.executeEdits("smss-context-menu", [{ range, text: "" }]);
			}
		});
	};

	const pasteFromClipboard = () => {
		withEditor(async (editor) => {
			let text = "";
			try {
				text = await navigator.clipboard.readText();
			} catch {
				// firefox does not expose clipboard reads to the page at all
				toast.add({
					type: "error",
					title: `The browser blocked clipboard access - use ${MODIFIER_KEY}+V to paste`,
				});
				return;
			}

			if (text) {
				editor.trigger("smss-context-menu", "paste", { text });
			}
		});
	};

	const runEditorAction = (actionId: string) => {
		withEditor((editor) => {
			editor.getAction(actionId)?.run();
		});
	};

	/**
	 * @name updateSMSSProperties
	 * @desc hit endpoint to update smss file
	 */
	const updateSMSSProperties = async () => {
		if (getSMSS.status !== "SUCCESS" || !getSMSS.data) {
			return;
		}

		const { smssHash } = getSMSS.data;
		try {
			let response = null;
			if (type === "PROJECT") {
				response = await updateProjectSmssProperties(
					id,
					value,
					smssHash,
					adminMode,
				);
			} else {
				response = await updateDatabaseSmssProperties(
					id,
					value,
					smssHash,
					adminMode,
				);
			}

			if (!response) {
				throw Error("No Response from server");
			}

			if (response.data.success) {
				setReadOnly(true);
				setHasConflict(false);
				// refresh it
				getSMSS.refresh();

				toast.add({
					type: "success",
					title: "Successfully updated SMSS Properties",
				});
			} else {
				toast.add({
					type: "error",
					title: "Unable to update SMSS Properties",
				});
			}
		} catch (error) {
			if (isSmssChangedError(error)) {
				setHasConflict(true);
				return;
			}

			toast.add({
				type: "error",
				title: `${error}: Unable to update SMSS Properties`,
			});
		}
	};

	/**
	 * Reads the SMSS again. The editor takes the latest text once it lands, so
	 * any unsaved edits are dropped, and so are the staged variable changes.
	 */
	const loadLatest = () => {
		setIsConfirmingLoadLatest(false);
		setHasConflict(false);
		setVariableChanges([]);
		getSMSS.refresh();
	};

	/**
	 * Loads the latest SMSS, asking first when the editor holds unsaved edits
	 * or the variables table holds staged changes that loading would drop.
	 */
	const handleLoadLatest = () => {
		if (hasUnsavedChanges) {
			setIsConfirmingLoadLatest(true);
			return;
		}

		loadLatest();
	};

	return (
		<div className="border-input dark:bg-input/30 w-full overflow-hidden rounded-md border bg-transparent">
			<div className="border-input bg-muted text-muted-foreground flex w-full flex-row items-center gap-1 border-b px-4 py-2">
				<Tooltip>
					<TooltipTrigger
						render={
							<Button
								aria-label={"Refresh"}
								variant="ghost"
								size="icon-sm"
								onClick={handleLoadLatest}
							/>
						}
					>
						<RefreshCwIcon className="size-3" />
					</TooltipTrigger>
					<TooltipContent>Refresh</TooltipContent>
				</Tooltip>
				<Label className="flex-1 truncate">SMSS Editor</Label>
				{isEngine && (
					<Tooltip>
						<TooltipTrigger
							render={
								<span
									className="inline-flex"
									tabIndex={hasUnsavedChanges ? 0 : undefined}
								/>
							}
						>
							<ToggleGroup
								variant="outline"
								size="sm"
								value={[view]}
								disabled={hasUnsavedChanges}
								onValueChange={([next]) => {
									if (
										next === "TEXT" ||
										next === "VARIABLES"
									) {
										setView(next);
									}
								}}
								aria-label="Show the SMSS as"
								data-test-id="updateSMSS-view-toggle"
							>
								<ToggleGroupItem value="TEXT">
									Text
								</ToggleGroupItem>
								<ToggleGroupItem value="VARIABLES">
									Variables
								</ToggleGroupItem>
							</ToggleGroup>
						</TooltipTrigger>
						<TooltipContent>
							{hasUnsavedChanges
								? "Save or discard your changes to switch views"
								: "Show the SMSS as text or as a table of variables"}
						</TooltipContent>
					</Tooltip>
				)}
				{view === "TEXT" && (
					<>
						<Tooltip>
							<TooltipTrigger
								render={
									<Toggle
										aria-label={
											wordWrap
												? "Disable Word Wrap"
												: "Enable Word Wrap"
										}
										size="sm"
										pressed={wordWrap}
										onPressedChange={setWordWrap}
										data-test-id="updateSMSS-wordWrap-btn"
									/>
								}
							>
								<WrapTextIcon />
							</TooltipTrigger>
							<TooltipContent>Word Wrap</TooltipContent>
						</Tooltip>
						<Tooltip>
							<TooltipTrigger
								render={
									<Button
										aria-label={
											readOnly
												? "Unlock Editor"
												: "Lock Editor"
										}
										variant="ghost"
										size="icon-sm"
										onClick={() => {
											const updated = !readOnly;
											if (
												updated &&
												savedSmss !== undefined
											) {
												setValue(savedSmss);
											}
											setReadOnly(!readOnly);
										}}
										data-test-id="updateSMSS-updateSNSS-btn"
									/>
								}
							>
								{readOnly ? <LockIcon /> : <UnlockIcon />}
							</TooltipTrigger>
							<TooltipContent>
								{readOnly ? "Unlock" : "Lock"}
							</TooltipContent>
						</Tooltip>
						<Tooltip>
							<TooltipTrigger
								render={
									<span
										className="inline-flex"
										tabIndex={
											readOnly || !hasUnsavedEdits
												? 0
												: undefined
										}
									/>
								}
							>
								<Button
									aria-label={"Update SMSS Properties"}
									disabled={readOnly || !hasUnsavedEdits}
									size="sm"
									onClick={() => {
										updateSMSSProperties();
									}}
									data-test-id="updateSMSS-editSNSS-btn"
								>
									Save
								</Button>
							</TooltipTrigger>
							<TooltipContent>
								{readOnly || !hasUnsavedEdits
									? readOnly
										? "You do not have permission to update these properties"
										: "No changes to save"
									: "Save"}
							</TooltipContent>
						</Tooltip>
					</>
				)}
			</div>

			{hasConflict && (
				<div className="border-input border-b p-4">
					<Alert variant="destructive">
						<AlertTitle>
							This SMSS changed since you opened it
						</AlertTitle>
						<AlertDescription>
							<p>
								Someone saved a newer version after you opened
								it, so your changes were not saved. Load the
								latest version to keep editing.
							</p>
							<Button
								type="button"
								variant="outline"
								size="sm"
								onClick={handleLoadLatest}
							>
								Load Latest
							</Button>
						</AlertDescription>
					</Alert>
				</div>
			)}

			<Suspense
				fallback={
					<div
						className="flex w-full items-center justify-center"
						style={{ height: editorHeight }}
					>
						<Spinner />
					</div>
				}
			>
				{getSMSS.status === "LOADING" && (
					<div
						className="flex w-full items-center justify-center"
						style={{ height: editorHeight }}
					>
						<Spinner />
					</div>
				)}
				{getSMSS.status === "ERROR" && (
					<div
						className="flex w-full items-center justify-center"
						style={{ height: editorHeight }}
					>
						<Muted className="text-destructive">
							{getSMSS.error?.message || "Failed to load SMSS"}
						</Muted>
					</div>
				)}
				{getSMSS.status === "SUCCESS" &&
					getSMSS.data &&
					view === "VARIABLES" && (
						<SmssVariablesTable
							engineId={id}
							entries={smssEntries}
							smssHash={getSMSS.data.smssHash}
							changes={variableChanges}
							onChangesChange={setVariableChanges}
							admin={adminMode}
							onSaved={() => {
								setHasConflict(false);
								getSMSS.refresh();
							}}
							onConflict={() => setHasConflict(true)}
						/>
					)}
				{getSMSS.status === "SUCCESS" && view === "TEXT" && (
					<ContextMenu>
						<ContextMenuTrigger
							render={
								<div
									className="w-full"
									style={{ height: editorHeight }}
								/>
							}
						>
							<CodeEditor
								code={value}
								language="plaintext"
								disabled={readOnly}
								options={{
									lineHeight: EDITOR_LINE_HEIGHT,
									minimap: {
										enabled: false,
									},
									// off so the right-click reaches the menu
									// below instead. Monaco still moves the
									// cursor to the click, and it leaves the
									// event alone for the trigger to pick up
									contextmenu: false,
									wordWrap: wordWrap ? "on" : "off",
									scrollbar: {
										alwaysConsumeMouseWheel: false,
									},
								}}
								onMount={handleEditorMount}
								onChange={(newValue) => {
									setValue(newValue || "");
								}}
							/>
						</ContextMenuTrigger>
						<ContextMenuContent
							className="w-52"
							data-test-id="SMSS-editor-menu"
						>
							{/*
							 * The editing items lead with a lock while the editor
							 * is read-only so their disabled state reads as "unlock
							 * first" rather than as broken, and the items that stay
							 * enabled are inset by the width that lock occupies so
							 * the labels hold one column either way. The inset has
							 * to fall back to undefined rather than false: the kit
							 * renders it as a data attribute, and data-inset="false"
							 * still matches the selector that pads the item.
							 */}
							<ContextMenuItem
								disabled={readOnly}
								onClick={() => copySelection(true)}
							>
								{readOnly && <LockIcon />}
								Cut
								<ContextMenuShortcut>
									{`${MODIFIER_KEY}+X`}
								</ContextMenuShortcut>
							</ContextMenuItem>
							<ContextMenuItem
								inset={readOnly || undefined}
								onClick={() => copySelection(false)}
							>
								Copy
								<ContextMenuShortcut>
									{`${MODIFIER_KEY}+C`}
								</ContextMenuShortcut>
							</ContextMenuItem>
							<ContextMenuItem
								disabled={readOnly}
								onClick={pasteFromClipboard}
							>
								{readOnly && <LockIcon />}
								Paste
								<ContextMenuShortcut>
									{`${MODIFIER_KEY}+V`}
								</ContextMenuShortcut>
							</ContextMenuItem>
							<ContextMenuSeparator />
							<ContextMenuItem
								inset={readOnly || undefined}
								onClick={() => runEditorAction("actions.find")}
							>
								Find
								<ContextMenuShortcut>
									{`${MODIFIER_KEY}+F`}
								</ContextMenuShortcut>
							</ContextMenuItem>
							<ContextMenuItem
								disabled={readOnly}
								onClick={() =>
									runEditorAction(
										"editor.action.startFindReplaceAction",
									)
								}
							>
								{readOnly && <LockIcon />}
								Replace
								<ContextMenuShortcut>
									{REPLACE_SHORTCUT}
								</ContextMenuShortcut>
							</ContextMenuItem>
						</ContextMenuContent>
					</ContextMenu>
				)}
			</Suspense>

			<Dialog
				open={isConfirmingLoadLatest}
				onOpenChange={setIsConfirmingLoadLatest}
			>
				<DialogContent>
					<DialogHeader>
						<DialogTitle className="text-base leading-6 font-medium">
							Load the latest SMSS?
						</DialogTitle>
						<DialogDescription>
							Your unsaved changes will be lost.
						</DialogDescription>
					</DialogHeader>
					<DialogFooter>
						<Button
							type="button"
							variant="outline"
							onClick={() => setIsConfirmingLoadLatest(false)}
						>
							Cancel
						</Button>
						<Button
							type="button"
							variant="destructive"
							onClick={loadLatest}
						>
							Load Latest
						</Button>
					</DialogFooter>
				</DialogContent>
			</Dialog>
		</div>
	);
};
