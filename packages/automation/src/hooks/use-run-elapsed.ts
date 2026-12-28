import { useEffect, useRef, useState } from "react";

/**
 * Milliseconds the current run has been going, ticking once a second while `running` and held at
 * the final value after it stops, so a run banner can show the elapsed time of a finished run.
 * Resets to 0 when a new run starts.
 */
export function useRunElapsed(running: boolean): number {
	const startedAtRef = useRef<number | null>(null);
	const [elapsedMs, setElapsedMs] = useState(0);

	useEffect(() => {
		if (!running) return;
		const startedAt = Date.now();
		startedAtRef.current = startedAt;
		setElapsedMs(0);
		const id = window.setInterval(() => {
			setElapsedMs(Date.now() - startedAt);
		}, 1000);
		return () => {
			window.clearInterval(id);
			setElapsedMs(Date.now() - startedAt);
		};
	}, [running]);

	return elapsedMs;
}
