import { DownloadIcon, UploadIcon } from "lucide-react";
import { useRef, useState } from "react";
import {
	type AutomationWorkflowDocument,
	buildAutomationImportSaveAggregate,
	downloadAutomationExport,
	downloadN8nExport,
	parseAutomationImportFileAsync,
} from "@semoss/automation";
import { usePixel, useSessionInsight } from "@semoss/sdk/react";
import type { Project } from "@semoss/shared";
import { Button } from "@semoss/ui/button";
import {
	Card,
	CardAction,
	CardDescription,
	CardHeader,
	CardTitle,
} from "@semoss/ui/card";
import {
	Dialog,
	DialogContent,
	DialogDescription,
	DialogFooter,
	DialogHeader,
	DialogTitle,
} from "@semoss/ui/dialog";
import {
	Select,
	SelectContent,
	SelectItem,
	SelectTrigger,
	SelectValue,
} from "@semoss/ui/select";
import { Spinner } from "@semoss/ui/spinner";
import { toast } from "@semoss/ui/toast";
import { P } from "@semoss/ui/typography";
import { encodeTextToBase64 } from "@semoss/utility/encoding";
import { getErrorMessage } from "@semoss/utility/error";

interface AutomationImportExportCardProps {
	/** The automation project whose workflow is imported and exported */
	project: Project;
}

interface SavedAutomation extends AutomationWorkflowDocument {
	nodeSources?: Record<string, string>;
}

interface PendingImport {
	document: AutomationWorkflowDocument;
	nodeSources: Record<string, string>;
	warnings: string[];
}

interface ModelEngine {
	engine_id: string;
	engine_name: string;
	engine_display_name?: string;
}

const LEAVE_DATABASE_UNASSIGNED = "__leave_database_unassigned__";

function isSavedAutomation(value: unknown): value is SavedAutomation {
	return (
		Boolean(value) &&
		typeof value === "object" &&
		(value as { formatVersion?: unknown }).formatVersion === 2 &&
		typeof (value as { graph?: unknown }).graph === "object"
	);
}

/**
 * Import and export an automation's workflow: export it as an automation file
 * or for n8n, and import a file, choosing a model engine for the model steps
 * that have none and a replacement for each database engine the user cannot
 * use before it is saved.
 */
export const AutomationImportExportCard = ({
	project,
}: AutomationImportExportCardProps) => {
	const { run: runPixel } = useSessionInsight();
	const fileInputRef = useRef<HTMLInputElement>(null);
	const [isExporting, setIsExporting] = useState(false);
	const [isImporting, setIsImporting] = useState(false);
	const [pendingImport, setPendingImport] = useState<PendingImport | null>(
		null,
	);
	const [modelEngineId, setModelEngineId] = useState("");
	const [databaseEngineMappings, setDatabaseEngineMappings] = useState<
		Record<string, string>
	>({});
	const modelEngines = usePixel<ModelEngine[]>(
		pendingImport
			? 'MyEngines(metaKeys=[], metaFilters=[{"tag":"text-generation"}], engineTypes=["MODEL"]);'
			: "",
		{ data: [] },
	);
	const hasDatabaseNodes =
		pendingImport?.document.graph.nodes.some((node) =>
			node.type.startsWith("database."),
		) ?? false;
	const databaseEngines = usePixel<ModelEngine[]>(
		hasDatabaseNodes
			? 'MyEngines(engineTypes=["DATABASE"], limit=[1000], offset=[0]);'
			: "",
		{ data: [] },
	);
	const unresolvedModelNodes = pendingImport?.document.graph.nodes.filter(
		(node) =>
			node.type.startsWith("model.") &&
			(typeof node.config.engineId !== "string" ||
				node.config.engineId.trim() === ""),
	);
	const importedDatabaseEngineIds = Array.from(
		new Set(
			(pendingImport?.document.graph.nodes ?? [])
				.filter((node) => node.type.startsWith("database."))
				.map((node) =>
					typeof node.config.engineId === "string"
						? node.config.engineId
						: "",
				),
		),
	);
	const accessibleDatabaseEngineIds = new Set(
		databaseEngines.data.map((engine) => engine.engine_id),
	);
	const databaseEngineOptions = [
		{ value: LEAVE_DATABASE_UNASSIGNED, label: "Leave unassigned" },
		...databaseEngines.data.map((engine) => ({
			value: engine.engine_id,
			label: engine.engine_display_name || engine.engine_name,
		})),
	];
	const unresolvedDatabaseEngineIds =
		databaseEngines.status === "SUCCESS"
			? importedDatabaseEngineIds.filter(
					(engineId) => !accessibleDatabaseEngineIds.has(engineId),
				)
			: [];
	const hasUnassignedDatabaseMapping = Object.values(
		databaseEngineMappings,
	).includes(LEAVE_DATABASE_UNASSIGNED);

	const loadAutomation = async (): Promise<SavedAutomation> => {
		const response = await runPixel(
			`GetAutomation(project=${JSON.stringify([project.project_id])});`,
		);
		const output = response.pixelReturn?.[0]?.output;
		if (!isSavedAutomation(output)) {
			throw new Error("No saved automation workflow was found.");
		}
		return output;
	};

	const exportAutomation = async (format: "native" | "n8n") => {
		try {
			setIsExporting(true);
			const automation = await loadAutomation();
			const name = project.project_display_name || project.project_name;
			const nodeSources = automation.nodeSources ?? {};
			if (format === "native") {
				downloadAutomationExport(name, automation, nodeSources);
				toast.add({ title: "Automation exported", type: "success" });
				return;
			}
			const warnings = downloadN8nExport(name, automation, nodeSources);
			if (warnings.length > 0) {
				toast.add({
					title: `Exported with ${warnings.length} warning(s)`,
					type: "warning",
				});
			} else {
				toast.add({
					title: "Automation exported to n8n",
					type: "success",
				});
			}
		} catch (error) {
			console.error(error);
			toast.add({
				title: getErrorMessage(error, "Unable to export automation."),
				type: "error",
			});
		} finally {
			setIsExporting(false);
		}
	};

	const selectImportFile = async (file: File) => {
		try {
			setIsImporting(true);
			const parsed = await parseAutomationImportFileAsync(
				await file.text(),
			);
			setDatabaseEngineMappings({});
			setPendingImport(parsed);
		} catch (error) {
			console.error(error);
			toast.add({
				title: getErrorMessage(error, "Unable to import automation."),
				type: "error",
			});
		} finally {
			setIsImporting(false);
		}
	};

	const saveImport = async () => {
		if (!pendingImport) return;
		if (unresolvedModelNodes?.length && !modelEngineId) {
			toast.add({
				title: "Select a model engine before importing.",
				type: "error",
			});
			return;
		}
		if (hasDatabaseNodes && databaseEngines.status !== "SUCCESS") {
			toast.add({
				title: "Unable to verify accessible database engines.",
				type: "error",
			});
			return;
		}
		if (
			unresolvedDatabaseEngineIds.some(
				(engineId) => !databaseEngineMappings[engineId],
			)
		) {
			toast.add({
				title: "Select a replacement for each inaccessible database engine.",
				type: "error",
			});
			return;
		}
		try {
			setIsImporting(true);
			const unresolvedModelNodeIds = new Set(
				(unresolvedModelNodes ?? []).map((node) => node.id),
			);
			const databaseEngineNames = new Map(
				databaseEngines.data.map((engine) => [
					engine.engine_id,
					engine.engine_display_name || engine.engine_name,
				]),
			);
			const document = {
				...pendingImport.document,
				graph: {
					...pendingImport.document.graph,
					nodes: pendingImport.document.graph.nodes.map((node) => {
						const importedEngineId =
							typeof node.config.engineId === "string"
								? node.config.engineId
								: "";
						const databaseEngineMapping =
							node.type.startsWith("database.") &&
							unresolvedDatabaseEngineIds.includes(
								importedEngineId,
							)
								? databaseEngineMappings[importedEngineId]
								: undefined;
						const databaseEngineId =
							databaseEngineMapping === LEAVE_DATABASE_UNASSIGNED
								? ""
								: databaseEngineMapping;
						const databaseEngineName =
							databaseEngineMapping === LEAVE_DATABASE_UNASSIGNED
								? ""
								: databaseEngineId
									? (databaseEngineNames.get(
											databaseEngineId,
										) ?? databaseEngineId)
									: undefined;
						const modelEngine = unresolvedModelNodeIds.has(node.id)
							? modelEngineId
							: undefined;
						if (
							databaseEngineMapping === undefined &&
							!modelEngine
						) {
							return node;
						}
						return {
							...node,
							config: {
								...node.config,
								...(databaseEngineMapping !== undefined
									? {
											engineId: databaseEngineId,
											engineName: databaseEngineName,
										}
									: {}),
								...(modelEngine
									? { engineId: modelEngine }
									: {}),
							},
						};
					}),
				},
			};
			const aggregate = buildAutomationImportSaveAggregate(
				pendingImport,
				document,
			);
			const response = await runPixel(
				`SaveAutomation(project=${JSON.stringify([project.project_id])}, json=${JSON.stringify([encodeTextToBase64(aggregate.definitionJson)])}, nodeSources=${JSON.stringify([encodeTextToBase64(aggregate.nodeSourcesJson)])});`,
			);
			if (response.errors.length > 0) {
				throw new Error(response.errors.join("\n"));
			}
			setPendingImport(null);
			setModelEngineId("");
			setDatabaseEngineMappings({});
			if (
				pendingImport.warnings.length > 0 ||
				hasUnassignedDatabaseMapping
			) {
				toast.add({
					title: `Automation imported with ${pendingImport.warnings.length + Number(hasUnassignedDatabaseMapping)} warning(s)${hasUnassignedDatabaseMapping ? "; database engines remain unassigned" : ""}`,
					type: "warning",
				});
			} else {
				toast.add({ title: "Automation imported", type: "success" });
			}
		} catch (error) {
			console.error(error);
			toast.add({
				title: getErrorMessage(error, "Unable to save automation."),
				type: "error",
			});
		} finally {
			setIsImporting(false);
		}
	};

	return (
		<>
			<Card>
				<CardHeader>
					<CardTitle>Automation Workflow</CardTitle>
					<CardDescription>
						Importing replaces the current workflow. Exporting here
						only downloads the automation definition, not the full
						project.
					</CardDescription>
					<CardAction className="flex flex-col gap-2 self-center sm:flex-row">
						<input
							ref={fileInputRef}
							type="file"
							accept=".json,application/json"
							className="sr-only"
							tabIndex={-1}
							aria-hidden="true"
							onChange={(event) => {
								const file = event.target.files?.[0];
								event.target.value = "";
								if (file) void selectImportFile(file);
							}}
						/>
						<Button
							type="button"
							variant="outline"
							size="sm"
							disabled={isImporting || isExporting}
							onClick={() => fileInputRef.current?.click()}
						>
							{isImporting ? (
								<Spinner className="size-4" />
							) : (
								<UploadIcon aria-hidden />
							)}
							Import Workflow
						</Button>
						<Button
							type="button"
							variant="outline"
							size="sm"
							disabled={isImporting || isExporting}
							onClick={() => void exportAutomation("native")}
						>
							{isExporting ? (
								<Spinner className="size-4" />
							) : (
								<DownloadIcon aria-hidden />
							)}
							Export SEMOSS
						</Button>
						<Button
							type="button"
							variant="outline"
							size="sm"
							disabled={isImporting || isExporting}
							onClick={() => void exportAutomation("n8n")}
						>
							<DownloadIcon aria-hidden />
							Export n8n
						</Button>
					</CardAction>
				</CardHeader>
			</Card>
			<Dialog
				open={pendingImport !== null}
				onOpenChange={(open) => {
					if (!open) {
						setPendingImport(null);
						setModelEngineId("");
						setDatabaseEngineMappings({});
					}
				}}
			>
				<DialogContent>
					<DialogHeader>
						<DialogTitle className="text-base leading-6 font-medium">
							Replace this automation?
						</DialogTitle>
						<DialogDescription>
							Importing replaces every step and connection in this
							automation.
						</DialogDescription>
					</DialogHeader>
					{pendingImport?.warnings.length ? (
						<P className="text-muted-foreground text-sm">
							{pendingImport.warnings.length} import warning(s)
							will be reported after saving.
						</P>
					) : null}
					{unresolvedModelNodes?.length ? (
						<div className="flex flex-col gap-2">
							<P className="text-sm">
								Select a model engine for{" "}
								{unresolvedModelNodes.length} imported model
								node(s).
							</P>
							<Select
								items={modelEngines.data.map((engine) => ({
									value: engine.engine_id,
									label: engine.engine_name,
								}))}
								value={modelEngineId}
								onValueChange={setModelEngineId}
								disabled={modelEngines.status === "LOADING"}
							>
								<SelectTrigger>
									<SelectValue placeholder="Select a model engine" />
								</SelectTrigger>
								<SelectContent>
									{modelEngines.data.map((engine) => (
										<SelectItem
											key={engine.engine_id}
											value={engine.engine_id}
										>
											{engine.engine_name}
										</SelectItem>
									))}
								</SelectContent>
							</Select>
						</div>
					) : null}
					{hasDatabaseNodes &&
						databaseEngines.status === "LOADING" && (
							<P className="text-sm">
								Checking database engine access...
							</P>
						)}
					{hasDatabaseNodes && databaseEngines.status === "ERROR" && (
						<div className="flex flex-col items-start gap-2">
							<P className="text-destructive text-sm">
								Could not load accessible database engines.
							</P>
							<Button
								variant="outline"
								onClick={() => databaseEngines.refresh()}
							>
								Retry
							</Button>
						</div>
					)}
					{unresolvedDatabaseEngineIds.map((engineId) => (
						<div className="flex flex-col gap-2" key={engineId}>
							<P className="text-sm">
								Choose a replacement for database engine{" "}
								{engineId || "(not selected)"}.
							</P>
							<Select
								value={databaseEngineMappings[engineId] ?? ""}
								items={databaseEngineOptions}
								onValueChange={(value) =>
									setDatabaseEngineMappings((previous) => ({
										...previous,
										[engineId]: value,
									}))
								}
								disabled={databaseEngines.status !== "SUCCESS"}
							>
								<SelectTrigger
									aria-label={`Replacement for database engine ${engineId || "not selected"}`}
								>
									<SelectValue placeholder="Select a database engine" />
								</SelectTrigger>
								<SelectContent>
									{databaseEngineOptions.map((option) => (
										<SelectItem
											key={option.value}
											value={option.value}
										>
											{option.label}
										</SelectItem>
									))}
								</SelectContent>
							</Select>
						</div>
					))}
					{hasUnassignedDatabaseMapping && (
						<P className="text-muted-foreground text-sm">
							Unassigned database steps need an accessible engine
							before they can be saved or run from the editor.
						</P>
					)}
					<DialogFooter>
						<Button
							variant="outline"
							disabled={isImporting}
							onClick={() => setPendingImport(null)}
						>
							Cancel
						</Button>
						<Button
							disabled={
								isImporting ||
								(hasDatabaseNodes &&
									databaseEngines.status !== "SUCCESS") ||
								unresolvedDatabaseEngineIds.some(
									(engineId) =>
										!databaseEngineMappings[engineId],
								) ||
								Boolean(
									unresolvedModelNodes?.length &&
										!modelEngineId,
								)
							}
							onClick={() => void saveImport()}
						>
							{isImporting && <Spinner className="size-4" />}
							Replace automation
						</Button>
					</DialogFooter>
				</DialogContent>
			</Dialog>
		</>
	);
};
