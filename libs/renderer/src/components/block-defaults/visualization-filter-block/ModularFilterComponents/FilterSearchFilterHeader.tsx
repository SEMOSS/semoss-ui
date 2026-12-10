import { Search, X } from "lucide-react";
import { Button } from "@semoss/ui/button";
import { Input } from "@semoss/ui/input";

const FilterSearchFilterHeader = ({
	searchText,
	setSearchText,
	setChecked,
}: {
	searchText: string;
	setSearchText: (val: string) => void;
	setChecked: (val: string[]) => void;
}) => (
	<div className="relative flex items-center">
		<Search className="text-muted-foreground absolute top-1/2 left-3 size-4 -translate-y-1/2" />
		<Input
			placeholder="Search"
			value={searchText}
			className="pr-9 pl-9"
			onChange={(e) => setSearchText(e.target.value)}
		/>
		{searchText && (
			<Button
				variant="ghost"
				size="icon-sm"
				className="absolute top-1/2 right-1 -translate-y-1/2"
				onClick={() => {
					setSearchText("");
					setChecked([]);
				}}
			>
				<X className="size-4" />
			</Button>
		)}
	</div>
);

export { FilterSearchFilterHeader };
