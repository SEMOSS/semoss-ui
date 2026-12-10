import { Search } from "lucide-react";
import type { ReactNode } from "react";
import { Input } from "@semoss/ui/input";
import { cn } from "@semoss/ui/utils";

interface PanelSearchProps {
	value: string;
	onChange: (value: string) => void;
	placeholder?: string;
	className?: string;
	/** Optional element rendered inside the input on the right (e.g. filter button). */
	trailing?: ReactNode;
	"data-testid"?: string;
}

/**
 * Shared search input for the left-side panels (Variables, Notebooks, Layers,
 * Blocks).
 *
 * Grows to fill its row so it can sit beside a panel's buttons rather than
 * above them. The row owns the padding; this owns only the field.
 */
export const PanelSearch = ({
	value,
	onChange,
	placeholder = "Search",
	className,
	trailing,
	"data-testid": dataTestId,
}: PanelSearchProps) => {
	return (
		<div className={cn("relative min-w-0 flex-1", className)}>
			<Search className="text-muted-foreground pointer-events-none absolute top-1/2 left-3 size-4 -translate-y-1/2" />
			<Input
				placeholder={placeholder}
				className={cn("w-full pl-9", trailing && "pr-10")}
				value={value}
				onChange={(e) => onChange(e.target.value)}
				data-testid={dataTestId}
			/>
			{trailing && (
				<div className="absolute top-1/2 right-2 flex -translate-y-1/2 items-center">
					{trailing}
				</div>
			)}
		</div>
	);
};
