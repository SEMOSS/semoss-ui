import { FormSelect, FormSelectItem } from "@semoss/ui/form";
import { GRANT_LEVEL_OPTIONS } from "./grant-levels";

/** Props for {@link GrantLevelSelect}. */
export interface GrantLevelSelectProps {
	/** Who gets the level and what each level allows there */
	description: string;
	/** Whether the select is disabled, while the form is submitted */
	disabled?: boolean;
}

/**
 * The Permission field of an Add dialog's form, its `level`: Read-Only or
 * Editor, with what each allows in its description. Use it inside a `Form`.
 */
export const GrantLevelSelect = ({
	description,
	disabled = false,
}: GrantLevelSelectProps) => (
	<FormSelect
		name="level"
		label="Permission"
		description={description}
		disabled={disabled}
		items={GRANT_LEVEL_OPTIONS}
		triggerClassName="w-full sm:w-56"
	>
		{GRANT_LEVEL_OPTIONS.map((option) => (
			<FormSelectItem key={option.value} value={option.value}>
				{option.label}
			</FormSelectItem>
		))}
	</FormSelect>
);
