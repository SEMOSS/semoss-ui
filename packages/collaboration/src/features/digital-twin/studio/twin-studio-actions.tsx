import type { ReactNode } from "react";

/** Keep actions in the page flow so every choice remains visible at high zoom. */
export function TwinStudioActions({ children }: { children: ReactNode }) {
	return (
		<div className="flex flex-wrap items-center justify-end gap-2">
			{children}
		</div>
	);
}
