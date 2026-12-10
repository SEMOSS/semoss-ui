import { Check, X } from "lucide-react";
import type * as React from "react";
import { useEffect, useMemo, useRef, useState } from "react";
import { Button } from "@semoss/ui/button";
import type { FilterComponentProps } from "../filter";
import { FilterIconComponent } from "./FilterIconComponent";

const FilterMultiselectComponent: React.FC<FilterComponentProps> = ({
	mode,
	listOptions = [],
	onApply,
	onReset,
}) => {
	const [inputValue, setInputValue] = useState("");
	const [selected, setSelected] = useState<string[]>([]);
	const [dropdownOpen, setDropdownOpen] = useState(false);
	const containerRef = useRef<HTMLDivElement>(null);

	const filteredOptions = useMemo(
		() =>
			listOptions.filter((opt) =>
				opt.toLowerCase().includes(inputValue.toLowerCase()),
			),
		[inputValue, listOptions],
	);

	useEffect(() => {
		const handleClickOutside = (e: globalThis.MouseEvent) => {
			if (
				containerRef.current &&
				!containerRef.current.contains(e.target as Node)
			) {
				setDropdownOpen(false);
			}
		};
		document.addEventListener("mousedown", handleClickOutside);
		return () =>
			document.removeEventListener("mousedown", handleClickOutside);
	}, []);

	const handleToggleOption = (option: string) => {
		setSelected((prev) =>
			prev.includes(option)
				? prev.filter((item) => item !== option)
				: [...prev, option],
		);
		setDropdownOpen(true);
	};

	const handleRemoveChip = (option: string) => {
		setSelected((prev) => prev.filter((item) => item !== option));
	};

	const handleApply = () => {
		onApply(selected, mode ?? "multiselect");
	};

	const handleReset = () => {
		setSelected([]);
		setInputValue("");
		if (onReset) onReset();
	};

	return (
		<div className="border-border flex w-full flex-col gap-4 rounded-md border p-4">
			<div className="flex items-center gap-2">
				<FilterIconComponent handleReset={handleReset} />
			</div>
			<div ref={containerRef} className="relative w-full">
				<div className="border-input bg-background focus-within:ring-ring flex w-full flex-wrap items-center gap-1 rounded-md border p-1 focus-within:ring-1">
					{selected.map((option) => (
						<span
							key={option}
							className="bg-secondary text-secondary-foreground inline-flex items-center gap-1 rounded-md px-2 py-0.5 text-xs font-medium"
						>
							{option}
							<button
								type="button"
								onClick={() => handleRemoveChip(option)}
								className="hover:bg-secondary-foreground/20 ml-0.5 rounded-full"
							>
								<X className="size-3" />
							</button>
						</span>
					))}
					<input
						value={inputValue}
						onChange={(e) => {
							setInputValue(e.target.value);
							setDropdownOpen(true);
						}}
						onFocus={() => setDropdownOpen(true)}
						placeholder="Search or select options..."
						className="min-w-[120px] flex-1 border-none bg-transparent px-2 py-1.5 text-sm outline-none"
					/>
				</div>
				{dropdownOpen && (
					<ul className="border-border bg-background absolute top-full z-[1305] m-0 mt-1 max-h-[220px] w-full list-none overflow-y-auto rounded-md border p-0 shadow-md">
						{filteredOptions.map((option) => (
							<li
								key={option}
								className="hover:bg-muted flex cursor-pointer items-center px-3 py-1.5 text-sm"
								onMouseDown={() => handleToggleOption(option)}
							>
								<span className="flex-1">{option}</span>
								{selected.includes(option) && (
									<Check className="text-primary size-4" />
								)}
							</li>
						))}
					</ul>
				)}
			</div>
			<div className="border-border mt-4 flex items-center justify-end border-t pt-4">
				<Button onClick={handleApply}>Apply</Button>
			</div>
		</div>
	);
};

export { FilterMultiselectComponent };
