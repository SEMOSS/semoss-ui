import type React from "react";

interface PanelProps {
	/** Children */
	children: React.ReactNode;

	/** Actions to render */
	actions?: React.ReactNode;
}
export const Panel: React.FC<PanelProps> = ({ children, actions = null }) => {
	return (
		<div className="bg-background text-foreground flex h-full w-full flex-col overflow-hidden">
			{actions ? (
				<div className="border-border bg-background flex w-full flex-col border-b">
					{actions}
				</div>
			) : null}
			<div className="bg-background min-h-0 w-full flex-1 overflow-hidden">
				{children}
			</div>
		</div>
	);
};
