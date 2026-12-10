import { Filter } from "lucide-react";
import { Button } from "@semoss/ui/button";

const FilterIconComponent = ({ handleReset }: { handleReset: () => void }) => (
	<Button variant="ghost" size="icon-sm" onClick={handleReset}>
		<Filter className="size-4" />
	</Button>
);

export { FilterIconComponent };
