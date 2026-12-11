import { useEffect, useState } from "react";
import { getRestEngineInfo, type RestEngineInfo } from "../../../api";

/**
 * Loads what the server shows about a REST engine (its call and parameters,
 * never its secret). Bump `reloadKey` to load it again after the engine is edited.
 */
export function useRestEngineInfo(
	engineId: string | undefined,
	reloadKey: number,
): { info: RestEngineInfo | null; error: string | null } {
	const [info, setInfo] = useState<RestEngineInfo | null>(null);
	const [error, setError] = useState<string | null>(null);

	// biome-ignore lint/correctness/useExhaustiveDependencies: reloadKey forces a reload after the engine is edited
	useEffect(() => {
		setInfo(null);
		setError(null);
		if (!engineId) return;
		let cancelled = false;
		getRestEngineInfo(engineId)
			.then((next) => {
				if (!cancelled) setInfo(next);
			})
			.catch((caught) => {
				if (!cancelled) {
					setError(
						caught instanceof Error
							? caught.message
							: String(caught),
					);
				}
			});
		return () => {
			cancelled = true;
		};
	}, [engineId, reloadKey]);

	return { info, error };
}
