import { useEffect, useState } from "react";
import { loadCostSettings } from "../enterprise-usage/cost-plugin";

/**
 * The same-origin path to the cost plugin, once it is known and only if the deployment turned
 * the plugin on with an `apiPath`. Until then, and whenever the configuration is missing, off or
 * unreadable, it is null: a page that needs the plugin simply does not offer itself.
 *
 * @param wanted - Skip the read entirely when nothing on the page can use the answer.
 */
export function useCostApiPath(wanted = true): string | null {
	const [apiPath, setApiPath] = useState<string | null>(null);
	useEffect(() => {
		if (!wanted) {
			setApiPath(null);
			return;
		}
		const controller = new AbortController();
		loadCostSettings(controller.signal)
			.then((settings) => {
				if (!controller.signal.aborted)
					setApiPath(settings?.apiPath ?? null);
			})
			.catch(() => {
				if (!controller.signal.aborted) setApiPath(null);
			});
		return () => controller.abort();
	}, [wanted]);
	return apiPath;
}
