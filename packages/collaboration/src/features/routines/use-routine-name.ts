import { useTranslation } from "@semoss/i18n";
import { findSystemRoutine } from "./system-routines";

/** Keep the catalog, history and sidebar labels consistent, including for owner-named routines. */
export function useRoutineName(): (
	id: string,
	customName?: string | null,
) => string {
	const { t } = useTranslation("workspace");
	return (id, customName) => {
		const system = findSystemRoutine(id);
		if (system?.id === "executive-email-assistant") {
			return t("executiveEmail.title", system.name);
		}
		return system?.name ?? (customName || "Untitled routine");
	};
}
