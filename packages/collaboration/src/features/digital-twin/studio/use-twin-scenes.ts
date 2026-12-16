import { useEffect, useState } from "react";
import { useInsight } from "@semoss/sdk/react";
import { getTwinStudio, retryTwinStudio, type Studio } from "./api/twin-studio";

/** Poll only while scenes are pending. A failed read keeps any visible pictures and offers an explicit retry. */
export function useTwinScenes() {
	const { actions } = useInsight();
	const [studio, setStudio] = useState<Studio | null>();
	const [error, setError] = useState<"loadError" | "retryError">();
	const [retrying, setRetrying] = useState(false);
	const [cycle, setCycle] = useState<{ from?: Studio }>({});
	useEffect(() => {
		if (retrying) return;
		let active = true;
		let timer: ReturnType<typeof setTimeout>;
		async function read(previous?: Studio) {
			try {
				const saved = await getTwinStudio(actions, previous);
				if (!active) return;
				setStudio(saved);
				setError(undefined);
				schedule(saved);
			} catch {
				if (active) setError("loadError");
			}
		}
		function schedule(previous: Studio | null) {
			if (previous?.scenes.some((scene) => scene.status === "pending"))
				timer = setTimeout(() => void read(previous), 5000);
		}
		if (cycle.from) schedule(cycle.from);
		else void read();
		return () => {
			active = false;
			clearTimeout(timer);
		};
	}, [actions, cycle, retrying]);

	const retry = async () => {
		if (!studio || retrying) return;
		setRetrying(true);
		try {
			const saved = await retryTwinStudio(actions, studio.revision);
			setStudio(saved);
			setError(undefined);
			setCycle({ from: saved });
		} catch {
			setCycle({ from: studio });
			setError("retryError");
		} finally {
			setRetrying(false);
		}
	};
	return {
		studio,
		error,
		retrying,
		retry,
		reload: () => setCycle({}),
	};
}
