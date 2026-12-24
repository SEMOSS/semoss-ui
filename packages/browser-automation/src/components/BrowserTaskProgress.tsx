import { useEffect, useState } from "react";
import { DropdownMenuLabel } from "@semoss/ui/next";

/** Refresh elapsed time only while the menu is open. */
export function BrowserTaskProgress({
	steps,
	startedAt,
}: {
	steps: number;
	startedAt: number;
}) {
	const [now, setNow] = useState(Date.now);
	useEffect(() => {
		const timer = window.setInterval(() => setNow(Date.now()), 1000);
		return () => window.clearInterval(timer);
	}, []);
	const seconds = Math.max(0, Math.floor((now - startedAt) / 1000));
	return (
		<DropdownMenuLabel className="text-muted-foreground tabular-nums">
			{steps} {steps === 1 ? "step" : "steps"} ·{" "}
			{Math.floor(seconds / 60)}:{String(seconds % 60).padStart(2, "0")}
		</DropdownMenuLabel>
	);
}
