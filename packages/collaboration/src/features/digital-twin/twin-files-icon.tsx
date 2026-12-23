import { FolderOpen } from "lucide-react";
import { cn } from "@semoss/ui/utils";
import type { AppIcon } from "@/components/common/app-icons";

/** The twin's collected files, shared by its navigation and section heading. */
export const TwinFilesIcon: AppIcon = ({ className }) => (
	<FolderOpen
		aria-hidden="true"
		className={cn(
			"fill-chart-5/25 text-chart-5 size-4 shrink-0",
			className,
		)}
	/>
);
