import { XIcon } from "lucide-react";
import { useState } from "react";
import { Badge } from "@semoss/ui/badge";
import { Button } from "@semoss/ui/button";
import { Input } from "@semoss/ui/input";

export interface ImportFormTagsFieldProps {
	/** Id of the input, so a label names it. */
	id?: string;
	/** Tags added so far. */
	value: string[];
	/** Called with the next list when a tag is added or removed. */
	onChange: (tags: string[]) => void;
	/** Input placeholder. */
	placeholder?: string;
	/** Accessible name of each tag's remove button. */
	removeLabel: (tag: string) => string;
	/** Locks the input and the remove buttons. */
	disabled?: boolean;
}

/** Adds free-text tags on Enter and lists them as secondary Badges with a remove action. */
export const ImportFormTagsField = ({
	id,
	value,
	onChange,
	placeholder,
	removeLabel,
	disabled,
}: ImportFormTagsFieldProps) => {
	const [draft, setDraft] = useState("");

	const commit = () => {
		const tag = draft.trim();
		if (tag && !value.includes(tag)) onChange([...value, tag]);
		setDraft("");
	};

	return (
		<div className="flex flex-col gap-2">
			<Input
				id={id}
				value={draft}
				placeholder={placeholder}
				disabled={disabled}
				onChange={(e) => setDraft(e.target.value)}
				onKeyDown={(e) => {
					if (e.key !== "Enter") return;
					// Enter would otherwise submit the surrounding form
					e.preventDefault();
					commit();
				}}
			/>
			{value.length > 0 ? (
				<div className="flex flex-wrap gap-1">
					{value.map((tag) => (
						<Badge key={tag} variant="secondary" className="pe-0.5">
							{tag}
							<Button
								type="button"
								variant="ghost"
								size="icon-xs"
								className="size-4"
								disabled={disabled}
								aria-label={removeLabel(tag)}
								onClick={() =>
									onChange(value.filter((t) => t !== tag))
								}
							>
								<XIcon aria-hidden="true" />
							</Button>
						</Badge>
					))}
				</div>
			) : null}
		</div>
	);
};
