import { useEffect, useState } from "react";
import { useInsight } from "@semoss/sdk/react";
import {
	getTwinStudio,
	regenerateTwinScene,
	retryTwinStudio,
	type Studio,
} from "./api/twin-studio";

/** Pause polling during a scene request so an older read cannot replace the returned gallery. */
export function useTwinScenes() {
	const { actions } = useInsight();
	const [studio, setStudio] = useState<Studio | null>();
	const [reconnecting, setReconnecting] = useState(false);
	const [error, setError] = useState<
		"loadError" | "retryError" | "regenerateError"
	>();
	const [starting, setStarting] = useState<"missing" | number>();
	const [cycle, setCycle] = useState<{ from?: Studio }>({});
	useEffect(() => {
		if (starting !== undefined) return;
		let active = true;
		let failures = 0;
		let timer: ReturnType<typeof setTimeout>;
		let interrupted: Studio | undefined;
		async function read(previous?: Studio) {
			try {
				// After a missed update ask for a fresh snapshot. No generation request is repeated.
				const saved = await getTwinStudio(
					actions,
					failures ? undefined : previous,
				);
				if (!active) return;
				failures = 0;
				setReconnecting(false);
				setStudio(saved);
				setError(undefined);
				schedule(saved);
			} catch {
				if (!active) return;
				if (!previous) {
					setError("loadError");
					return;
				}
				// A failed progress check says nothing about the saved pictures or the model jobs.
				interrupted = previous;
				failures++;
				if (failures >= 2) setReconnecting(true);
				timer = setTimeout(
					resume,
					Math.min(5_000 * 2 ** (failures - 1), 30_000),
				);
			}
		}
		function resume() {
			if (!interrupted) return;
			clearTimeout(timer);
			const previous = interrupted;
			interrupted = undefined;
			void read(previous);
		}
		function schedule(previous: Studio | null) {
			if (previous?.scenes.some((scene) => scene.status === "pending"))
				timer = setTimeout(() => void read(previous), 5000);
		}
		if (cycle.from) schedule(cycle.from);
		else void read();
		window.addEventListener("online", resume);
		return () => {
			active = false;
			clearTimeout(timer);
			window.removeEventListener("online", resume);
		};
	}, [actions, cycle, starting]);

	const start = async (target: "missing" | number) => {
		if (!studio || starting !== undefined) return;
		if (
			target !== "missing" &&
			(!studio.supportsRedraw ||
				studio.scenes[target]?.status !== "ready")
		)
			return;
		setStarting(target);
		setError(undefined);
		setReconnecting(false);
		try {
			const saved =
				target === "missing"
					? await retryTwinStudio(actions, studio.revision)
					: await regenerateTwinScene(
							actions,
							studio.revision,
							target,
						);
			setStudio(saved);
			setError(undefined);
			setCycle({ from: saved });
		} catch {
			setCycle({ from: studio });
			setError(target === "missing" ? "retryError" : "regenerateError");
		} finally {
			setStarting(undefined);
		}
	};
	return {
		studio,
		error,
		reconnecting,
		retrying: starting === "missing",
		regenerating: typeof starting === "number" ? starting : undefined,
		retry: () => start("missing"),
		regenerate: (index: number) => start(index),
		reload: () => setCycle({}),
	};
}
