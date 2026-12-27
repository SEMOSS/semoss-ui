import type { ReactNode } from "react";
import { useTheme } from "@semoss/ui/theme-provider";
import { cn } from "@semoss/ui/utils";

interface OfficeViewerFrameProps {
	/** The retained viewer and any host-owned controls. */
	children: ReactNode;
	/** Accessible name identifying the open file. */
	label: string;
	/** Additional host layout classes. Vendor CSS scopes belong inside this frame. */
	className?: string;
}

/** Contains native Office chrome and exposes the host color scheme. */
export const OfficeViewerFrame = ({
	children,
	label,
	className,
}: OfficeViewerFrameProps) => {
	const { resolvedTheme } = useTheme();

	return (
		<section
			aria-label={label}
			data-office-theme={resolvedTheme}
			className={cn(
				"office-viewer-scope bg-background text-foreground relative size-full min-h-0 min-w-0 font-sans",
				className,
			)}
		>
			{children}
		</section>
	);
};
