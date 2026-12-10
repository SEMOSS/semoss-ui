import { Info, Trash2 } from "lucide-react";
import { Button } from "@semoss/ui/button";

/** Shows the image file currently chosen for the block. */
export const SelectedItem = ({ file, setData }) => {
	return file ? (
		<div>
			<div className="flex items-center gap-2">
				<span className="text-sm">{file.fileName}</span>
				<Button
					variant="ghost"
					size="icon-sm"
					data-testid="remove-image"
					aria-label="delete"
					onClick={() => {
						setData("src", "");
					}}
				>
					<Trash2 className="text-destructive size-4" />
				</Button>
			</div>
			<p className="text-muted-foreground mt-0 flex items-center gap-1 text-xs">
				<Info className="size-4" />
				Delete current file to upload a new one.
			</p>
		</div>
	) : null;
};
