import { FileDown } from "lucide-react";
import { Button } from "@semoss/ui/button";
import {
	Tooltip,
	TooltipContent,
	TooltipProvider,
	TooltipTrigger,
} from "@semoss/ui/tooltip";

interface CustomToolbarProps {
	frameName?: string;
	onExportCsv: () => void;
}

export const CustomToolbar = ({
	frameName,
	onExportCsv,
}: CustomToolbarProps) => {
	return (
		<div className="flex items-center gap-2 border-b px-2 py-2">
			<div style={{ flex: 1 }} />
			<TooltipProvider>
				<Tooltip>
					<TooltipTrigger
						render={
							<Button
								variant="ghost"
								size="sm"
								onClick={onExportCsv}
							/>
						}
					>
						<FileDown className="mr-1.5 size-4" />
						Export
					</TooltipTrigger>
					<TooltipContent>Export CSV</TooltipContent>
				</Tooltip>
			</TooltipProvider>
		</div>
	);
};
