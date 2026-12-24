import { type KeyboardEvent, useRef, useState } from "react";
import {
	Combobox,
	ComboboxChip,
	ComboboxChips,
	ComboboxChipsInput,
	ComboboxContent,
	ComboboxItem,
	ComboboxList,
	useComboboxAnchor,
} from "@semoss/ui/combobox";
import { normalizeTagArray } from "@/utility";

interface CatalogTagInputProps {
	/** Selected tag values */
	value?: string[] | string;
	/** Callback fired when tag collection changes */
	onChange: (value: string[]) => void;
	/** Placeholder for the inline input */
	placeholder: string;
	/** Id of the inline input, so a label can name it */
	id?: string;
	/** Optional test id for the input */
	testId?: string;
	/** Values suggested as the user types */
	options?: string[];
}

/**
 * Tags typed or picked one at a time, shown as chips: the kit's multi-select
 * Combobox (`ComboboxChips`). Enter adds the suggestion picked with the arrow
 * keys, or else the text typed; leaving the field adds what was typed too.
 * Suggestions already picked are left out of the list.
 */
export const CatalogTagInput = ({
	value,
	onChange,
	placeholder,
	id,
	testId,
	options,
}: CatalogTagInputProps) => {
	const anchor = useComboboxAnchor();
	const [inputValue, setInputValue] = useState("");
	const [open, setOpen] = useState(false);
	// the suggestion the arrow keys or pointer are on, so Enter knows whether to add it or the text
	const highlighted = useRef<string | undefined>(undefined);
	const selectedTags = normalizeTagArray(value)
		.map((tag) => tag.trim())
		.filter((tag) => tag !== "");

	const query = inputValue.trim().toLowerCase();
	const suggestions = (options ?? []).filter(
		(option) =>
			!selectedTags.includes(option) &&
			option.toLowerCase().includes(query),
	);

	const addTag = (tag: string) => {
		const trimmed = tag.trim();
		if (trimmed && !selectedTags.includes(trimmed)) {
			onChange([...selectedTags, trimmed]);
		}
		setInputValue("");
	};

	const handleKeyDown = (event: KeyboardEvent<HTMLInputElement>) => {
		// a highlighted suggestion is added by the combobox itself
		if (event.key === "Enter" && !highlighted.current) {
			event.preventDefault();
			addTag(inputValue);
		}
	};

	return (
		<Combobox<string, true>
			multiple
			value={selectedTags}
			onValueChange={(next) => {
				onChange(next);
				setInputValue("");
			}}
			open={open && suggestions.length > 0}
			onOpenChange={setOpen}
			inputValue={inputValue}
			onInputValueChange={(text, details) => {
				// The combobox clears typed text whenever its list closes, which
				// happens as soon as nothing matches; that would wipe a new tag
				// mid-typing. Text is cleared by addTag and picks instead.
				if (details.reason === "input-clear") {
					return;
				}
				setInputValue(text);
				highlighted.current = undefined;
			}}
			onItemHighlighted={(item) => {
				highlighted.current = item;
			}}
			items={suggestions}
			filter={null}
		>
			<ComboboxChips ref={anchor} className="w-full">
				{selectedTags.map((tag) => (
					<ComboboxChip key={tag} removeLabel={`Remove ${tag}`}>
						{tag}
					</ComboboxChip>
				))}
				<ComboboxChipsInput
					id={id}
					placeholder={placeholder}
					onKeyDown={handleKeyDown}
					onBlur={() => addTag(inputValue)}
					data-testid={testId}
				/>
			</ComboboxChips>
			<ComboboxContent anchor={anchor}>
				<ComboboxList>
					{suggestions.map((option) => (
						<ComboboxItem key={option} value={option}>
							<span className="flex-1 truncate">{option}</span>
						</ComboboxItem>
					))}
				</ComboboxList>
			</ComboboxContent>
		</Combobox>
	);
};
