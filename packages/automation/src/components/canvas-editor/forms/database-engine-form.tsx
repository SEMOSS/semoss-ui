import {
	ChevronDown,
	ChevronRight,
	Database,
	Loader2,
	Search,
} from "lucide-react";
import { useEffect, useId, useMemo, useState } from "react";
import { runPixel } from "@semoss/sdk";
import { Field, FieldLabel } from "@semoss/ui/field";
import { Input } from "@semoss/ui/input";
import type { DatabaseEngineConfig } from "../../../domain/automation.types";
import { getAutomationNodeDefinition } from "../../../domain/automation-node-catalog";
import { EnginePickerField } from "./engine-picker-field";
import { BoundInput } from "./pill-input";

interface TableStructure {
	table: string;
	columns: { column: string; type: string }[];
}

interface DatabaseEngineFormProps {
	/** Current node config */
	config: DatabaseEngineConfig;
	/** Output variable names produced by upstream nodes, offered as autocomplete */
	upstreamVars: string[];
	/** Called with the updated config on every field change */
	onChange: (c: DatabaseEngineConfig) => void;
	/** When true, all mutating controls are disabled; schema browsing stays usable */
	readOnly?: boolean;
}

export function DatabaseEngineForm({
	config,
	upstreamVars,
	onChange,
	readOnly = false,
}: DatabaseEngineFormProps) {
	const limitId = useId();
	const limitDescriptionId = useId();
	const limitSchema =
		getAutomationNodeDefinition("database.query")?.configSchema.limit;
	const minimumLimit = limitSchema?.minimum;
	const maximumLimit = limitSchema?.maximum;
	const [structure, setStructure] = useState<TableStructure[]>([]);
	const [schemaLoading, setSchemaLoading] = useState(false);
	const [schemaError, setSchemaError] = useState(false);
	const [searchTerm, setSearchTerm] = useState("");
	const [expandedTables, setExpandedTables] = useState<
		Record<string, boolean>
	>({});

	useEffect(() => {
		if (!config.engineId) {
			setStructure([]);
			setSchemaError(false);
			return;
		}
		// Switching engines leaves the previous fetch in flight. Without this
		// guard a slow response for the engine just deselected would land on top
		// of the one now selected, and its finally would clear the spinner while
		// the current engine is still loading.
		let cancelled = false;
		setSchemaLoading(true);
		setSchemaError(false);
		runPixel(
			`META|GetDatabaseTableStructure(database=["${config.engineId}"]);`,
		)
			.then((res) => {
				if (cancelled) return;
				const rows = res.pixelReturn?.[0]?.output as unknown[][] | null;
				if (!Array.isArray(rows)) {
					setStructure([]);
					setSchemaError(true);
					return;
				}
				const byTable: Record<
					string,
					{ column: string; type: string }[]
				> = {};
				for (const row of rows) {
					if (!Array.isArray(row) || row.length < 3) continue;
					const t = String(row[5] ?? row[0] ?? "").trim();
					const c = String(row[4] ?? row[1] ?? "").trim();
					const type =
						String(row[2] ?? "UNKNOWN").trim() || "UNKNOWN";
					if (!t || !c) continue;
					if (!byTable[t]) byTable[t] = [];
					byTable[t].push({ column: c, type });
				}
				setStructure(
					Object.entries(byTable).map(([table, columns]) => ({
						table,
						columns,
					})),
				);
			})
			.catch(() => {
				if (cancelled) return;
				setStructure([]);
				setSchemaError(true);
			})
			.finally(() => {
				if (!cancelled) setSchemaLoading(false);
			});
		return () => {
			cancelled = true;
		};
	}, [config.engineId]);

	const searchedStructure = useMemo(() => {
		if (!searchTerm) return structure;
		const term = searchTerm.toLowerCase();
		return structure.filter(
			(t) =>
				t.table.toLowerCase().includes(term) ||
				t.columns.some((c) => c.column.toLowerCase().includes(term)),
		);
	}, [structure, searchTerm]);

	const toggleTable = (table: string) =>
		setExpandedTables((prev) => ({ ...prev, [table]: !prev[table] }));

	// Clicking replaces the whole expression with a SELECT, which only makes sense for a
	// read node. On insert and update the tree stays as a reference for table and column
	// names so a click cannot overwrite a half-written statement.
	const canInsertQuery = !readOnly && config.operation === "query";

	const insertTable = (table: string) => {
		if (!canInsertQuery) return;
		onChange({ ...config, expression: `SELECT * FROM ${table}` });
	};

	const insertColumn = (table: string, column: string) => {
		if (!canInsertQuery) return;
		onChange({ ...config, expression: `SELECT ${column} FROM ${table}` });
	};

	return (
		<div className="flex flex-col gap-4">
			<EnginePickerField
				label="Database Engine"
				name={config.engineName || ""}
				value={config.engineId}
				engineTypes={["DATABASE"]}
				required
				disabled={readOnly}
				onChange={(e) =>
					onChange({
						...config,
						engineId: e.engine_id,
						engineName: e.engine_display_name ?? e.engine_name,
					})
				}
			/>

			<BoundInput
				label="Query"
				required
				value={config.expression}
				onChange={(v) => onChange({ ...config, expression: v })}
				upstreamVars={upstreamVars}
				mono
				minRows={6}
				readOnly={readOnly}
			/>

			<BoundInput
				label="Parameters (JSON array, optional)"
				value={config.parameters ?? ""}
				onChange={(value) => onChange({ ...config, parameters: value })}
				upstreamVars={upstreamVars}
				placeholder={'["$' + '{loop.item.appointmentBlockId}"]'}
				mono
				minRows={3}
				readOnly={readOnly}
			/>

			{config.operation === "query" && (
				<Field>
					<FieldLabel htmlFor={limitId}>Result limit</FieldLabel>
					<Input
						id={limitId}
						aria-describedby={limitDescriptionId}
						type="number"
						min={minimumLimit}
						max={maximumLimit}
						value={config.limit}
						onChange={(event) =>
							onChange({
								...config,
								limit: event.target.value
									? Number(event.target.value)
									: 50,
							})
						}
						disabled={readOnly}
					/>
					<p
						id={limitDescriptionId}
						className="text-muted-foreground text-xs"
					>
						{minimumLimit !== undefined &&
						maximumLimit !== undefined
							? `${minimumLimit.toLocaleString()}–${maximumLimit.toLocaleString()} rows`
							: "Enter the maximum number of rows to return."}
					</p>
				</Field>
			)}

			{config.engineId && (
				<div className="flex flex-col gap-2">
					<div className="flex items-center gap-2">
						<span className="text-muted-foreground text-xs font-medium">
							Schema
						</span>
						{schemaLoading && (
							<Loader2 className="text-muted-foreground h-3 w-3 animate-spin" />
						)}
						<span className="text-muted-foreground/60 ml-auto text-xs">
							{canInsertQuery ? "click to insert" : "reference"}
						</span>
					</div>

					<div className="relative">
						<Search className="text-muted-foreground/60 absolute top-1/2 left-2 h-3 w-3 -translate-y-1/2" />
						<Input
							value={searchTerm}
							onChange={(e) => setSearchTerm(e.target.value)}
							placeholder="Filter tables and columns"
							className="h-7 pl-6 text-xs"
						/>
					</div>

					<div className="max-h-52 overflow-y-auto rounded border text-xs">
						{schemaLoading && searchedStructure.length === 0 ? (
							<div className="text-muted-foreground flex items-center justify-center py-6">
								<Loader2 className="h-4 w-4 animate-spin" />
							</div>
						) : searchedStructure.length === 0 ? (
							<p className="text-muted-foreground py-4 text-center">
								{schemaError
									? "Failed to load schema"
									: "No tables found"}
							</p>
						) : (
							searchedStructure.map((table) => (
								<div
									key={table.table}
									className="border-b last:border-0"
								>
									<div className="flex items-center">
										<button
											type="button"
											onClick={(e) => {
												e.stopPropagation();
												toggleTable(table.table);
											}}
											className="text-muted-foreground hover:text-foreground flex items-center px-1.5 py-1.5"
										>
											{expandedTables[table.table] ? (
												<ChevronDown className="h-3 w-3" />
											) : (
												<ChevronRight className="h-3 w-3" />
											)}
										</button>
										<button
											type="button"
											onClick={() =>
												insertTable(table.table)
											}
											disabled={!canInsertQuery}
											className="hover:bg-muted/50 flex flex-1 items-center gap-1.5 py-1.5 pr-2 text-left disabled:cursor-default disabled:hover:bg-transparent"
											title={
												canInsertQuery
													? `SELECT * FROM ${table.table}`
													: table.table
											}
										>
											<Database className="text-chart-2 h-3 w-3 shrink-0" />
											<span className="font-medium">
												{table.table}
											</span>
										</button>
									</div>

									{expandedTables[table.table] && (
										<div className="bg-secondary border-t">
											{table.columns.map((col) => (
												<button
													key={col.column}
													type="button"
													onClick={() =>
														insertColumn(
															table.table,
															col.column,
														)
													}
													disabled={!canInsertQuery}
													className="hover:bg-muted/50 flex w-full items-center gap-1.5 py-1 pr-2 pl-7 text-left disabled:cursor-default disabled:hover:bg-transparent"
													title={
														canInsertQuery
															? `SELECT ${col.column} FROM ${table.table}`
															: col.column
													}
												>
													<span className="text-foreground/80 flex-1 font-mono">
														{col.column}
													</span>
													<span className="text-muted-foreground/60 shrink-0 text-xs">
														{col.type}
													</span>
												</button>
											))}
										</div>
									)}
								</div>
							))
						)}
					</div>
				</div>
			)}
		</div>
	);
}
