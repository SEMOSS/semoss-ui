import { MousePointerClick, Plus, Trash2 } from "lucide-react";
import { useContext, useEffect, useRef, useState } from "react";
import {
	Button,
	Field,
	FieldDescription,
	FieldLabel,
	Input,
	Select,
	SelectContent,
	SelectItem,
	SelectTrigger,
	SelectValue,
	toast,
} from "@semoss/ui/next";
import { getErrorMessage } from "@semoss/utility/error";
import type {
	PptxChartSeries,
	TemplatePptxConfig,
	TemplatePptxReplacement,
} from "../../../domain/automation-workflow.types";
import type { PptxTemplateShape } from "../../../domain/pptx-template-shapes";
import { readPptxTemplateShapes } from "../../../hooks/read-pptx-template-shapes";
import { PptxPickContext } from "../pptx-pick-context";
import { BoundInput } from "./pill-input";
import { PptxTemplateSelect } from "./pptx-template-select";

export interface PptxShapePayload {
	shapeName: string;
	shapeType: string;
}

export interface TemplatePptxFormProps {
	config: TemplatePptxConfig;
	upstreamVars: string[];
	onChange: (c: TemplatePptxConfig) => void;
	/** The automation's project, whose assets are searched for templates. */
	appId?: string;
	readOnly?: boolean;
}

function deriveReplacementType(
	shapeType: string,
): TemplatePptxReplacement["type"] {
	const t = shapeType.toLowerCase();
	if (t.includes("image") || t.includes("picture")) return "image";
	if (t.includes("chart")) return "chart";
	return "text";
}

function makeDefaultReplacement(
	shapeName: string,
	type: TemplatePptxReplacement["type"],
): TemplatePptxReplacement {
	if (type === "chart") {
		return { shapeName, type: "chart", categories: [], series: [] };
	}
	return { shapeName, type, value: "" };
}

// ---------------------------------------------------------------------------
// Chart sub-editor
// ---------------------------------------------------------------------------

let nextSeriesKey = 0;

interface ChartEditorProps {
	categories: string[] | string;
	series: PptxChartSeries[];
	readOnly: boolean;
	upstreamVars: string[];
	onCategoriesChange: (cats: string[] | string) => void;
	onSeriesChange: (series: PptxChartSeries[]) => void;
}

/** Returns true when the value is an exact variable reference like ${foo.bar}. */
function isVarRef(value: string): boolean {
	return /^\$\{[^}]+\}$/.test(value.trim());
}

/** Serializes categories for display in the plain comma input (non-ref path). */
function categoriesToString(cats: string[] | string): string {
	if (typeof cats === "string") return cats;
	return cats.join(", ");
}

/** Serializes series values for display in the plain comma input (non-ref path). */
function valuesToString(values: number[] | string): string {
	if (typeof values === "string") return values;
	return values.join(", ");
}

function ChartEditor({
	categories,
	series,
	readOnly,
	upstreamVars,
	onCategoriesChange,
	onSeriesChange,
}: ChartEditorProps) {
	const seriesKeysRef = useRef<string[]>([]);
	while (seriesKeysRef.current.length < series.length) {
		seriesKeysRef.current.push(`series-${nextSeriesKey++}`);
	}
	seriesKeysRef.current.length = series.length;

	const categoriesIsRef =
		typeof categories === "string" && isVarRef(categories);

	const addSeries = () => {
		onSeriesChange([...series, { name: "", values: [] }]);
	};

	const removeSeries = (idx: number) => {
		seriesKeysRef.current = seriesKeysRef.current.filter(
			(_, i) => i !== idx,
		);
		onSeriesChange(series.filter((_, i) => i !== idx));
	};

	const updateSeriesName = (idx: number, name: string) => {
		onSeriesChange(series.map((s, i) => (i === idx ? { ...s, name } : s)));
	};

	const updateSeriesValues = (idx: number, raw: string) => {
		// Keep as a variable reference string; otherwise parse as numbers.
		const next: number[] | string = isVarRef(raw)
			? raw
			: raw
					.split(",")
					.map((v) => Number(v.trim()))
					.filter((v) => !Number.isNaN(v));
		onSeriesChange(
			series.map((s, i) => (i === idx ? { ...s, values: next } : s)),
		);
	};

	const handleCategoriesChange = (raw: string) => {
		// Keep as a variable reference string; otherwise split into an array.
		const next: string[] | string = isVarRef(raw)
			? raw
			: raw
					.split(",")
					.map((v) => v.trim())
					.filter(Boolean);
		onCategoriesChange(next);
	};

	return (
		<div className="flex flex-col gap-2">
			<div className="flex flex-col gap-1">
				<span className="text-muted-foreground text-[11px]">
					Categories{" "}
					{!categoriesIsRef && (
						<span className="opacity-60">(comma-separated)</span>
					)}
				</span>
				<BoundInput
					label=""
					value={categoriesToString(categories)}
					placeholder="Q1, Q2, Q3, Q4 or ${variable}"
					onChange={handleCategoriesChange}
					upstreamVars={upstreamVars}
					readOnly={readOnly}
				/>
			</div>

			<div className="flex flex-col gap-1.5">
				<span className="text-muted-foreground text-[11px]">
					Series
				</span>
				{series.map((s, idx) => (
					<div
						key={seriesKeysRef.current[idx]}
						className="bg-background flex flex-col gap-1 rounded border p-2"
					>
						<div className="flex items-center gap-1.5">
							<Input
								className="h-7 flex-1 text-xs"
								value={s.name}
								placeholder="Series name"
								disabled={readOnly}
								onChange={(e) =>
									updateSeriesName(idx, e.target.value)
								}
							/>
							{!readOnly && (
								<button
									type="button"
									className="text-muted-foreground hover:text-destructive transition-colors"
									onClick={() => removeSeries(idx)}
								>
									<Trash2 className="h-3.5 w-3.5" />
								</button>
							)}
						</div>
						<BoundInput
							label=""
							value={valuesToString(s.values)}
							placeholder="5.1, 5.8, 6.9, 7.7 or ${variable}"
							onChange={(raw) => updateSeriesValues(idx, raw)}
							upstreamVars={upstreamVars}
							readOnly={readOnly}
						/>
					</div>
				))}
				{!readOnly && (
					<Button
						variant="outline"
						size="sm"
						className="h-7 self-start text-xs"
						onClick={addSeries}
					>
						<Plus className="mr-1 h-3 w-3" />
						Add series
					</Button>
				)}
			</div>
		</div>
	);
}

// ---------------------------------------------------------------------------
// Main form
// ---------------------------------------------------------------------------

export function TemplatePptxForm({
	config,
	upstreamVars,
	onChange,
	appId = "",
	readOnly = false,
}: TemplatePptxFormProps) {
	const { shapeSelection, onPickShapes, runInsightId } =
		useContext(PptxPickContext);
	const [pickMode, setPickMode] = useState(false);
	const pickModeRef = useRef(pickMode);
	pickModeRef.current = pickMode;

	const configRef = useRef(config);
	configRef.current = config;
	const onChangeRef = useRef(onChange);
	onChangeRef.current = onChange;
	const toastIdRef = useRef<string | number | undefined>(undefined);

	// A toast's action edits this step, so it must not outlive the form.
	useEffect(() => () => void toast.dismiss(toastIdRef.current), []);

	useEffect(() => {
		if (!shapeSelection || !pickModeRef.current || readOnly) return;
		const { shapeName, shapeType } = shapeSelection;
		const c = configRef.current;
		const alreadyAdded = c.replacements.some(
			(r) => r.shapeName === shapeName,
		);
		if (!alreadyAdded) {
			onChangeRef.current({
				...c,
				replacements: [
					...c.replacements,
					makeDefaultReplacement(
						shapeName,
						deriveReplacementType(shapeType),
					),
				],
			});
		}
		toast.dismiss(toastIdRef.current);
		toastIdRef.current = toast(
			alreadyAdded
				? `${shapeName} is already a replacement`
				: `${shapeName} was added to Shape Replacements`,
			{
				action: {
					label: alreadyAdded ? "Remove" : "Undo",
					onClick: () =>
						onChangeRef.current({
							...configRef.current,
							replacements: configRef.current.replacements.filter(
								(r) => r.shapeName !== shapeName,
							),
						}),
				},
			},
		);
	}, [shapeSelection, readOnly]);

	const handlePickToggle = () => {
		if (!pickMode) onPickShapes?.(config.templateFile);
		setPickMode(!pickMode);
	};

	// Shapes are read from the template the first time the dropdown opens, and
	// kept only for the template they came from.
	const [shapeList, setShapeList] = useState<{
		templateFile: string;
		status: "loading" | "ready" | "error";
		shapes: PptxTemplateShape[];
		error?: string;
	} | null>(null);
	const currentShapeList =
		shapeList?.templateFile === config.templateFile ? shapeList : null;
	const addedShapeNames = new Set(
		config.replacements.map((r) => r.shapeName),
	);
	const selectableShapes = (currentShapeList?.shapes ?? []).filter(
		(shape) => !addedShapeNames.has(shape.shapeName),
	);

	const handleShapeSelectOpen = (open: boolean) => {
		const { templateFile } = config;
		if (
			!open ||
			(currentShapeList && currentShapeList.status !== "error")
		) {
			return;
		}
		setShapeList({ templateFile, status: "loading", shapes: [] });
		readPptxTemplateShapes(appId, runInsightId, templateFile).then(
			(shapes) =>
				setShapeList((current) =>
					current?.templateFile === templateFile
						? { templateFile, status: "ready", shapes }
						: current,
				),
			(error: unknown) =>
				setShapeList((current) =>
					current?.templateFile === templateFile
						? {
								templateFile,
								status: "error",
								shapes: [],
								error: getErrorMessage(
									error,
									"Could not list the template's shapes.",
								),
							}
						: current,
				),
		);
	};

	const handleSelectShape = (shapeName: string) => {
		const shape = selectableShapes.find((s) => s.shapeName === shapeName);
		if (!shape || readOnly) return;
		onChange({
			...config,
			replacements: [
				...config.replacements,
				makeDefaultReplacement(shape.shapeName, shape.type),
			],
		});
	};

	const changeType = (
		index: number,
		type: TemplatePptxReplacement["type"],
	) => {
		if (readOnly) return;
		const next = config.replacements.map((existing, i) =>
			i === index
				? makeDefaultReplacement(existing.shapeName, type)
				: existing,
		);
		onChange({ ...config, replacements: next });
	};

	const updateValue = (index: number, value: string) => {
		if (readOnly) return;
		const next = config.replacements.map((r, i) =>
			i === index && (r.type === "text" || r.type === "image")
				? { ...r, value }
				: r,
		);
		onChange({ ...config, replacements: next });
	};

	const updateChartCategories = (
		index: number,
		categories: string[] | string,
	) => {
		if (readOnly) return;
		const next = config.replacements.map((r, i) =>
			i === index && r.type === "chart" ? { ...r, categories } : r,
		);
		onChange({ ...config, replacements: next });
	};

	const updateChartSeries = (index: number, series: PptxChartSeries[]) => {
		if (readOnly) return;
		const next = config.replacements.map((r, i) =>
			i === index && r.type === "chart" ? { ...r, series } : r,
		);
		onChange({ ...config, replacements: next });
	};

	const removeReplacement = (index: number) => {
		if (readOnly) return;
		onChange({
			...config,
			replacements: config.replacements.filter((_, i) => i !== index),
		});
	};

	return (
		<div className="flex flex-col gap-4">
			<PptxTemplateSelect
				value={config.templateFile}
				appId={appId}
				runInsightId={runInsightId}
				onChange={(templateFile) =>
					onChange({ ...config, templateFile })
				}
				disabled={readOnly}
			/>

			<BoundInput
				label="Output File Name"
				value={config.outputFileName ?? ""}
				placeholder="output"
				description="Name for the generated file, without extension. .pptx and a timestamp are added automatically."
				onChange={(v) =>
					onChange({ ...config, outputFileName: v || undefined })
				}
				upstreamVars={upstreamVars}
				readOnly={readOnly}
			/>

			<Field>
				<FieldLabel>Shape Replacements</FieldLabel>
				<FieldDescription>
					Select a shape from the template, or click{" "}
					<strong>Pick Shapes</strong> to open the template and select
					shapes on the slide.
				</FieldDescription>

				{!readOnly && (
					<Select
						value=""
						onValueChange={handleSelectShape}
						onOpenChange={handleShapeSelectOpen}
						disabled={!config.templateFile}
					>
						<SelectTrigger
							className="mt-1 h-8 text-xs"
							aria-label="Select Shapes"
						>
							<SelectValue placeholder="Select Shapes" />
						</SelectTrigger>
						<SelectContent>
							{selectableShapes.map((shape) => (
								<SelectItem
									key={shape.shapeName}
									value={shape.shapeName}
								>
									{shape.shapeName}
								</SelectItem>
							))}
							{selectableShapes.length === 0 && (
								<SelectItem value="__status" disabled>
									{currentShapeList?.status === "error"
										? currentShapeList.error
										: currentShapeList?.status === "ready"
											? currentShapeList.shapes.length ===
												0
												? "No replaceable shapes found"
												: "All shapes added"
											: "Loading shapes..."}
								</SelectItem>
							)}
						</SelectContent>
					</Select>
				)}

				{!readOnly && (
					<Button
						variant={pickMode ? "default" : "outline"}
						size="sm"
						className="mt-1 flex items-center gap-1.5 self-start text-xs"
						onClick={handlePickToggle}
					>
						<MousePointerClick className="h-3.5 w-3.5" />
						{pickMode ? "Picking — click a shape" : "Pick Shapes"}
					</Button>
				)}

				{config.replacements.length === 0 ? (
					<p className="text-muted-foreground mt-2 text-[11px]">
						No shapes selected. Use Pick Shapes to add replacements.
					</p>
				) : (
					<div className="mt-2 flex flex-col gap-3">
						{config.replacements.map((r, i) => (
							<div
								key={r.shapeName}
								className="bg-muted/30 rounded-lg border p-3"
							>
								<div className="mb-2 flex items-center justify-between">
									<span className="text-foreground font-mono text-[11px]">
										{r.shapeName}
									</span>
									{!readOnly && (
										<button
											type="button"
											className="text-muted-foreground hover:text-destructive transition-colors"
											onClick={() => removeReplacement(i)}
										>
											<Trash2 className="h-3.5 w-3.5" />
										</button>
									)}
								</div>

								<div className="flex flex-col gap-2">
									<div className="flex items-center gap-2">
										<span className="text-muted-foreground w-10 shrink-0 text-[11px]">
											Type
										</span>
										<Select
											value={r.type}
											onValueChange={(v: string) =>
												changeType(
													i,
													v as TemplatePptxReplacement["type"],
												)
											}
											disabled={readOnly}
										>
											<SelectTrigger className="h-7 text-xs">
												<SelectValue />
											</SelectTrigger>
											<SelectContent>
												<SelectItem value="text">
													Text
												</SelectItem>
												<SelectItem value="image">
													Image
												</SelectItem>
												<SelectItem value="chart">
													Chart
												</SelectItem>
											</SelectContent>
										</Select>
									</div>

									{r.type === "chart" ? (
										<ChartEditor
											categories={r.categories}
											series={r.series}
											readOnly={readOnly}
											upstreamVars={upstreamVars}
											onCategoriesChange={(cats) =>
												updateChartCategories(i, cats)
											}
											onSeriesChange={(s) =>
												updateChartSeries(i, s)
											}
										/>
									) : (
										<BoundInput
											label="Value"
											value={r.value}
											placeholder={
												r.type === "image"
													? "path/to/image.png"
													: "Replacement text"
											}
											onChange={(v) => updateValue(i, v)}
											upstreamVars={upstreamVars}
											readOnly={readOnly}
										/>
									)}
								</div>
							</div>
						))}
					</div>
				)}
			</Field>
		</div>
	);
}
