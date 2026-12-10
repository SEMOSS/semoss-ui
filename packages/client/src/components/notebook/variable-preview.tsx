import { observer } from "mobx-react-lite";
import { type JSX, useCallback, useMemo } from "react";
import {
	Renderer,
	type SerializedState,
	useBlocks,
	type Variable,
} from "@semoss/renderer";
import { Separator } from "@semoss/ui/separator";
import { isOutputJSON } from "@semoss/utility/json";
import PreviewButton from "@/assets/img/PreviewRounded.png";
import { JsonValueViewer } from "@/components/common/json-value-viewer";
import {
	type EnginesByType,
	findEngineRecord,
	getVariableTypeLabel,
	VariableIcon,
} from "./variable-icon";

interface VariablePreviewProps {
	/**
	 * Which variable to preview
	 */
	variable: Variable;

	/**
	 * id of the variable
	 */
	id: string;

	/**
	 * Engines lookup (for resolving engine display name + icon)
	 */
	engines: EnginesByType;
}

/**
 * Pull the most representative source code/text out of a cell's parameters so we
 * can preview the cell's *intent* when it hasn't yet been executed. Code cells
 * keep their source in `parameters.code`, query-import cells in
 * `parameters.selectQuery`, etc. We fall back to a JSON dump if we don't
 * recognise the shape.
 */
const extractCellCode = (
	parameters: Record<string, unknown> | undefined,
): string => {
	if (!parameters) return "";
	const candidateKeys = [
		"code",
		"selectQuery",
		"query",
		"prompt",
		"text",
		"value",
	];
	for (const key of candidateKeys) {
		const v = parameters[key];
		if (typeof v === "string" && v.trim().length > 0) return v;
	}
	return JSON.stringify(parameters, null, 2);
};

export const VariablePreview = observer(
	(props: VariablePreviewProps): JSX.Element => {
		const { variable, id, engines } = props;
		const { state } = useBlocks();

		const getStateWithBlock = useCallback(
			(to: string) => {
				try {
					const block = state.getBlock(to);
					const s: SerializedState = {
						version: "1.0.0-alpha.3",
						executionOrder: [],
						variables: {},
						queries: {},
						blocks: {
							"page-1": {
								id: "page-1",
								widget: "page",
								parent: null,
								data: {
									style: {
										display: "flex",
										justifyContent: "center",
										alignItems: "center",
										backgroundColor: "var(--background)",
									},
								},
								listeners: {
									onPageLoad: {
										type: "sync",
										order: [],
									},
								},
								slots: {
									content: {
										name: "content",
										children: [to],
									},
								},
							},
							[to]: {
								id: block.id,
								widget: block.widget,
								data: block.data,
								parent: null,
								listeners: block.listeners,
								slots: block.slots,
							},
						},
					};

					return s;
				} catch {
					return null;
				}
			},
			[state],
		);

		const engine = useMemo(
			() => findEngineRecord(variable, engines),
			[variable, engines],
		);

		const typeLabel = useMemo(() => {
			if (engine) return engine.engine_name;
			return getVariableTypeLabel(variable.type);
		}, [variable, engine]);

		// For cell vars, also show which notebook (query) they belong to.
		const parentNotebook = useMemo(() => {
			if (variable.type !== "cell") return null;
			const to = variable.to;
			if (!to) return null;
			try {
				return state.getNotebook(to)?.id ?? to;
			} catch {
				return to;
			}
		}, [variable, state]);

		const { content, executed } = useMemo<{
			content: JSX.Element;
			executed: boolean;
		}>(() => {
			try {
				if (variable.type === "block") {
					const config = variable.to
						? getStateWithBlock(variable.to)
						: null;
					if (config) {
						return {
							content: (
								<div className="relative w-full min-w-0 overflow-hidden">
									<Renderer state={config} preview={true} />
								</div>
							),
							executed: true,
						};
					}
					return {
						content: (
							<span className="text-destructive text-sm font-semibold">
								Block is no longer available
							</span>
						),
						executed: false,
					};
				}

				if (variable.type === "cell" && variable.cellId) {
					const notebook = state.getNotebook(variable.to);
					const cell = notebook?.getCell(variable.cellId);
					if (cell?.output !== undefined && cell?.output !== null) {
						const value = isOutputJSON(cell.output);
						return {
							content:
								value != null ? (
									<JsonValueViewer value={value} />
								) : (
									<span className="text-muted-foreground text-sm break-all">
										{String(cell.output)}
									</span>
								),
							executed: true,
						};
					}
					return {
						content: (
							<pre className="bg-muted/50 w-full overflow-x-auto rounded-md px-3 py-2 font-mono text-xs break-words whitespace-pre-wrap">
								{extractCellCode(
									cell?.parameters as Record<string, unknown>,
								) || "—"}
							</pre>
						),
						executed: false,
					};
				}

				if (variable.type === "query") {
					if (!variable.to) {
						return {
							content: (
								<span className="text-muted-foreground text-sm">
									Value is undefined
								</span>
							),
							executed: false,
						};
					}
					const notebook = state.getNotebook(variable.to);
					if (
						notebook?.output !== undefined &&
						notebook?.output !== null
					) {
						const value = isOutputJSON(notebook.output);
						return {
							content:
								value != null ? (
									<JsonValueViewer value={value} />
								) : (
									<span className="text-muted-foreground text-sm break-all">
										{String(notebook.output)}
									</span>
								),
							executed: true,
						};
					}
					// fall back to the last cell's code
					const list = notebook?.list ?? [];
					const lastCellId = list[list.length - 1];
					const lastCell = lastCellId
						? notebook?.getCell(lastCellId)
						: null;
					return {
						content: (
							<pre className="bg-muted/50 w-full overflow-x-auto rounded-md px-3 py-2 font-mono text-xs break-words whitespace-pre-wrap">
								{extractCellCode(
									lastCell?.parameters as Record<
										string,
										unknown
									>,
								) || "—"}
							</pre>
						),
						executed: false,
					};
				}

				// primitive / engine types — show resolved value
				const found = state.parseVariable(`{{${id}}}`);
				const value = isOutputJSON(found);
				if (value != null) {
					return {
						content: <JsonValueViewer value={value} />,
						executed: true,
					};
				}
				return {
					content: (
						<span className="text-muted-foreground text-sm break-all">
							{typeof found === "string"
								? found
								: JSON.stringify(found)}
						</span>
					),
					executed: true,
				};
			} catch {
				return {
					content: (
						<span className="text-muted-foreground text-sm">
							Value is undefined
						</span>
					),
					executed: false,
				};
			}
		}, [variable, id, state, getStateWithBlock]);

		const valueRow = useMemo(() => {
			let val: string;

			if (variable.type === "block") {
				try {
					if (!variable.to) {
						val = "undefined";
					} else {
						const blockData = state.getBlock(variable.to).data as
							| { value?: unknown }
							| undefined;
						val =
							blockData?.value !== undefined
								? String(blockData.value)
								: "undefined";
					}
				} catch {
					val = "undefined";
				}
			} else {
				const found = state.parseVariable(`{{${id}}}`);
				val = typeof found === "string" ? found : JSON.stringify(found);
			}
			return val;
		}, [variable, id, state]);

		return (
			<div className="bg-background flex h-auto max-h-[80vh] w-[min(calc(100vw-2rem),26rem)] flex-col items-start overflow-hidden rounded-xl shadow-lg">
				<div className="flex w-full items-center gap-2 px-4 py-3">
					<VariableIcon
						variable={variable}
						engines={engines}
						className="size-5"
					/>
					<div className="flex min-w-0 flex-1 flex-col">
						<span className="truncate text-sm font-medium">
							{id}
						</span>
						<span className="text-muted-foreground truncate text-xs">
							{typeLabel}
							{parentNotebook && (
								<>
									{" "}
									·{" "}
									<span className="font-medium">
										in {parentNotebook}
									</span>
								</>
							)}
						</span>
					</div>
				</div>
				<Separator />
				<div className="flex items-center gap-2 px-4 py-2">
					<img src={PreviewButton} alt="" className="h-5 w-5" />
					<span className="text-primary text-sm font-medium">
						{executed ? "Preview" : "Source (not yet executed)"}
					</span>
				</div>
				<div className="flex max-h-[220px] w-full flex-col items-start gap-2 overflow-y-auto px-4 pb-3">
					{content}
				</div>
				<Separator />
				<div className="flex w-full flex-col items-start gap-1 overflow-y-auto px-4 py-3">
					<div className="flex w-full gap-2">
						<span className="text-sm font-medium">Name:</span>
						<span className="text-muted-foreground min-w-0 text-sm break-all">
							{id}
						</span>
					</div>
					<div className="flex w-full gap-2">
						<span className="text-sm font-medium">Type:</span>
						<span className="text-muted-foreground min-w-0 text-sm break-all">
							{typeLabel}
						</span>
					</div>
					{parentNotebook && (
						<div className="flex w-full gap-2">
							<span className="text-sm font-medium">
								Notebook:
							</span>
							<span className="text-muted-foreground min-w-0 text-sm break-all">
								{parentNotebook}
							</span>
						</div>
					)}
					<div className="flex w-full gap-2">
						<span className="text-sm font-medium">Value:</span>
						<span className="text-muted-foreground min-w-0 text-sm break-all">
							{valueRow}
						</span>
					</div>
				</div>
			</div>
		);
	},
);
