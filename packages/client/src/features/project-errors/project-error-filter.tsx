import { useId } from "react";
import {
	Select,
	SelectContent,
	SelectItem,
	SelectTrigger,
	SelectValue,
} from "@semoss/ui/next";

interface ProjectErrorFilterProps {
	/** Accessible name and visible filter label. */
	label: string;
	/** The active filter value. */
	value: string;
	/** Values and labels to show in the filter. */
	options: readonly (readonly [string, string])[];
	/** Applies the filter selection. */
	onChange: (value: string) => void;
}

/** Presents a compact labelled filter above the error table. */
export function ProjectErrorFilter({
	label,
	value,
	options,
	onChange,
}: ProjectErrorFilterProps) {
	const labelId = useId();
	return (
		<div className="flex min-w-0 flex-col gap-1.5 text-sm font-medium">
			<span id={labelId}>{label}</span>
			<Select value={value} onValueChange={onChange}>
				<SelectTrigger aria-labelledby={labelId} className="w-full">
					<SelectValue />
				</SelectTrigger>
				<SelectContent>
					{options.map(([key, text]) => (
						<SelectItem key={key} value={key}>
							{text}
						</SelectItem>
					))}
				</SelectContent>
			</Select>
		</div>
	);
}
