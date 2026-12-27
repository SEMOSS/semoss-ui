import { Search } from "lucide-react";
import { type Ref, useId, useState } from "react";
import type { CatalogType } from "@semoss/shared";
import {
	Field,
	FieldDescription,
	FieldLabel,
	FieldLegend,
	FieldSet,
} from "@semoss/ui/field";
import {
	InputGroup,
	InputGroupAddon,
	InputGroupInput,
} from "@semoss/ui/input-group";
import { RadioGroup } from "@semoss/ui/radio-group";
import { GrantChoiceCard } from "@/features/granted-access/grant-choice-card";
import { GrantTypeSelect } from "@/features/grants/grant-type-select";
import {
	ALL_GRANT_TYPES,
	toEngineTypeOptions,
	toProjectTypeOptions,
} from "@/features/grants/grant-types";
import { ALL_ENGINE_TYPES } from "@/utility/catalog";
import type { DependencyOption } from "./catalog-dependency-draft";
import { DependencyOptionList } from "./dependency-option-list";
import {
	DEPENDENCY_PROJECT_TYPES,
	type DependencySource,
	useDependencyOptions,
} from "./use-dependency-options";

/** The type select's choices for each source, built once. */
const TYPE_OPTIONS = {
	ENGINE: toEngineTypeOptions(ALL_ENGINE_TYPES),
	PROJECT: toProjectTypeOptions(DEPENDENCY_PROJECT_TYPES),
} as const;

/** Props for {@link DependencyTargetPicker}. */
export interface DependencyTargetPickerProps {
	/** The owner, which is never offered */
	catalogId: string;
	/** The targets the draft already links to, listed as Added and not pickable */
	linkedIds: ReadonlySet<string>;
	/** The ids of the targets picked, engines and projects alike */
	pickedIds: ReadonlySet<string>;
	/** Picks a target, or unpicks one already picked */
	onToggle: (option: DependencyOption) => void;
	/** Whether the field shows a problem, such as nothing picked */
	isInvalid?: boolean;
	/** The id of the field's error, which the list is described by */
	errorId?: string;
	/** The search box, so the dialog can give it focus as it opens */
	searchRef?: Ref<HTMLInputElement>;
}

/**
 * The targets field of the Add Dependencies dialog, laid out as Add Access
 * picks what to share: Engines or Projects as two cards, then a Type select
 * (All Types or one type, each with its icon) beside the search, then the
 * ones the user can see (`DependencyOptionList`). Any number can be picked,
 * from both sources; a pick stays while the source, the type or the search
 * changes, and changing the source starts the type over. A target already
 * linked reads Added and cannot be picked; each one picked reads Selected,
 * and picking it again unpicks it.
 */
export const DependencyTargetPicker = ({
	catalogId,
	linkedIds,
	pickedIds,
	onToggle,
	isInvalid = false,
	errorId,
	searchRef,
}: DependencyTargetPickerProps) => {
	const searchId = useId();
	const hintId = useId();
	const [source, setSource] = useState<DependencySource>("ENGINE");
	const [type, setType] = useState<string>(ALL_GRANT_TYPES);
	const [search, setSearch] = useState("");
	const sourceTypes: readonly CatalogType[] =
		source === "ENGINE" ? ALL_ENGINE_TYPES : DEPENDENCY_PROJECT_TYPES;
	const read = useDependencyOptions({
		catalogId,
		search,
		source,
		typeFilter: sourceTypes.find((option) => option === type),
	});
	const sourceLabel = source === "ENGINE" ? "engines" : "projects";

	return (
		<div className="flex flex-col gap-4">
			<FieldSet>
				<FieldLegend variant="label" className="mb-2">
					Kind of Dependency
				</FieldLegend>
				<RadioGroup
					value={source}
					onValueChange={(value) => {
						setSource(value === "PROJECT" ? "PROJECT" : "ENGINE");
						setType(ALL_GRANT_TYPES);
					}}
					className="sm:grid-cols-2"
				>
					<GrantChoiceCard
						value="ENGINE"
						title="Engines"
						description="Models, databases, vector databases, storage and the other engines it uses."
					/>
					<GrantChoiceCard
						value="PROJECT"
						title="Projects"
						description="Apps, agents, skills and the other projects it uses."
					/>
				</RadioGroup>
			</FieldSet>
			<div className="grid gap-4 sm:grid-cols-3">
				<GrantTypeSelect
					label="Type"
					options={TYPE_OPTIONS[source]}
					value={type}
					onChange={setType}
				/>
				<Field className="sm:col-span-2" data-invalid={isInvalid}>
					<FieldLabel htmlFor={searchId}>
						{source === "ENGINE"
							? "Engines to Add"
							: "Projects to Add"}
					</FieldLabel>
					<InputGroup>
						<InputGroupAddon>
							<Search aria-hidden="true" />
						</InputGroupAddon>
						<InputGroupInput
							ref={searchRef}
							id={searchId}
							type="search"
							placeholder={`Search ${sourceLabel}`}
							aria-describedby={hintId}
							value={search}
							onChange={(event) => setSearch(event.target.value)}
						/>
					</InputGroup>
				</Field>
			</div>
			<div className="flex flex-col gap-2">
				<DependencyOptionList
					read={read}
					sourceLabel={sourceLabel}
					isSelected={(option) => pickedIds.has(option.catalog_id)}
					isDisabled={(option) => linkedIds.has(option.catalog_id)}
					getStatus={(option) =>
						linkedIds.has(option.catalog_id)
							? "Added"
							: pickedIds.has(option.catalog_id)
								? "Selected"
								: null
					}
					onPick={onToggle}
					isInvalid={isInvalid}
					errorId={errorId}
					className="h-56"
				/>
				<FieldDescription id={hintId}>
					Pick as many as you need: each one joins the list below, and
					picking it again takes it off.
				</FieldDescription>
			</div>
		</div>
	);
};
