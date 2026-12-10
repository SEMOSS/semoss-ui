import { Copy } from "lucide-react";
import { Button } from "@semoss/ui/button";
import { toast } from "@semoss/ui/toast";
import { Tooltip, TooltipContent, TooltipTrigger } from "@semoss/ui/tooltip";
import { copyTextToClipboard } from "@semoss/utility/clipboard";

interface ResourceIdProps {
	/** The project's or engine's id. */
	id: string;
	/** Its name, which says which id the button copies. */
	name: string;
}

/** A project's or engine's id, with a button that copies it, as the catalog cards have. */
export const ResourceId = ({ id, name }: ResourceIdProps) => (
	<div className="flex min-w-0 items-center gap-1">
		<p className="text-muted-foreground truncate text-xs">id: {id}</p>
		<Tooltip>
			<TooltipTrigger
				render={
					<Button
						type="button"
						variant="ghost"
						size="icon-sm"
						className="text-muted-foreground size-5 shrink-0"
						aria-label={`Copy the id of ${name}`}
						onClick={() =>
							void copyTextToClipboard(id, {
								onSuccess: () =>
									toast.add({
										type: "success",
										title: "Copied to clipboard",
									}),
								onError: () =>
									toast.add({
										type: "error",
										title: "Failed to copy",
									}),
							})
						}
					/>
				}
			>
				<Copy className="size-3" aria-hidden="true" />
			</TooltipTrigger>
			<TooltipContent>Copy ID</TooltipContent>
		</Tooltip>
	</div>
);
