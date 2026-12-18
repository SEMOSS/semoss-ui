import { usePixel } from "@semoss/sdk/react";
import type { Engine } from "@semoss/shared";
import { EngineSelect } from "@semoss/shared";
import { Field, FieldLabel } from "@semoss/ui/field";
import {
	Select,
	SelectContent,
	SelectItem,
	SelectTrigger,
	SelectValue,
} from "@semoss/ui/select";

interface EnginePickerFieldProps {
	/** Field label shown above the engine picker */
	label: string;
	/** Currently selected engine's display name */
	name: string;
	/** Currently selected engine ID */
	value: string;
	/** Engine types to filter the picker to (e.g. ["DATABASE"]) */
	engineTypes: Engine["engine_type"][];
	/** Called with the full engine object when the user selects an engine */
	onChange: (e: Engine) => void;
	/** Whether a selected engine is required before the automation can run */
	required?: boolean;
	/** When true, the picker is locked to its current selection */
	disabled?: boolean;
	/** Optional exact engine subtypes accepted by this node. */
	allowedEngineSubtypes?: string[];
	/** Optional engine subtypes that this node cannot execute. */
	excludedEngineSubtypes?: string[];
	/** Optional model capabilities that this node cannot use, such as RERANKING. */
	excludedCapabilities?: string[];
}

export function EnginePickerField({
	label,
	name,
	value,
	engineTypes,
	onChange,
	required = false,
	disabled = false,
	allowedEngineSubtypes,
	excludedEngineSubtypes,
	excludedCapabilities,
}: EnginePickerFieldProps) {
	// Workflow JSON persists the stable engine ID, not a display label that can
	// become stale. Resolve the label from the current user's accessible catalog
	// when reopening an existing node.
	const { data: selectedEngines } = usePixel<Engine[]>(
		value && !name
			? `META | MyEngines(engine=${JSON.stringify([value])}, engineTypes=${JSON.stringify(engineTypes)});`
			: "",
		{ data: [] },
	);
	const resolvedName = selectedEngines[0]
		? selectedEngines[0].engine_display_name ||
			selectedEngines[0].engine_name
		: "";
	const isRestricted = Boolean(
		allowedEngineSubtypes?.length ||
			excludedEngineSubtypes?.length ||
			excludedCapabilities?.length,
	);
	const { data: candidateEngines } = usePixel<Engine[]>(
		isRestricted
			? `META | MyEngines(engineTypes=${JSON.stringify(engineTypes)}, limit=[1000], offset=[0]);`
			: "",
		{ data: [] },
	);
	const selectableEngines = candidateEngines.filter((engine) => {
		const subtype = engine.engine_subtype ?? "";
		if (
			allowedEngineSubtypes?.length &&
			!allowedEngineSubtypes.includes(subtype)
		) {
			return false;
		}
		const capability = engine.capabilities?.capability ?? "";
		return (
			!excludedEngineSubtypes?.includes(subtype) &&
			!excludedCapabilities?.includes(capability)
		);
	});

	return (
		<Field>
			<FieldLabel>
				{label}
				{required && (
					<span className="text-destructive ml-1" aria-hidden>
						*
					</span>
				)}
			</FieldLabel>
			{isRestricted ? (
				<Select
					value={value}
					items={selectableEngines.map((engine) => ({
						value: engine.engine_id,
						label: engine.engine_display_name || engine.engine_name,
					}))}
					onValueChange={(engineId) => {
						const engine = selectableEngines.find(
							(candidate) => candidate.engine_id === engineId,
						);
						if (engine) onChange(engine);
					}}
					disabled={disabled}
				>
					<SelectTrigger>
						<SelectValue
							placeholder={name || resolvedName || "Select"}
						/>
					</SelectTrigger>
					<SelectContent>
						{selectableEngines.map((engine) => (
							<SelectItem
								key={engine.engine_id}
								value={engine.engine_id}
							>
								{engine.engine_display_name ||
									engine.engine_name}
							</SelectItem>
						))}
					</SelectContent>
				</Select>
			) : (
				<EngineSelect
					name={name || resolvedName || value}
					value={value}
					engineTypes={engineTypes}
					onChange={onChange}
					disabled={disabled}
				/>
			)}
		</Field>
	);
}
