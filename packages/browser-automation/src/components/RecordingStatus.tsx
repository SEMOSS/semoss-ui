import { useEffect, useState } from "react";
import { Button } from "@semoss/ui/next";

/** Tracks the current recording window without rerendering the viewer. */
export function RecordingStatus({
	count,
	onOpen,
}: {
	count: number;
	onOpen: () => void;
}) {
	const [seconds, setSeconds] = useState(0);
	useEffect(() => {
		const start = Date.now();
		const timer = window.setInterval(
			() => setSeconds(Math.floor((Date.now() - start) / 1000)),
			1000,
		);
		return () => window.clearInterval(timer);
	}, []);
	const time = [Math.floor(seconds / 60), seconds % 60]
		.map((n) => String(n).padStart(2, "0"))
		.join(":");
	return (
		<Button
			size="sm"
			variant="ghost"
			onClick={onOpen}
			aria-label={`Recording ${time}, ${count} steps. Show steps`}
			className="gap-2 tabular-nums max-sm:px-1"
		>
			<span className="bg-destructive size-2 rounded-full motion-safe:animate-pulse" />
			<span className="hidden lg:inline">Recording</span>
			{time}
			<span className="text-muted-foreground hidden sm:inline">
				{count} {count === 1 ? "step" : "steps"}
			</span>
		</Button>
	);
}
