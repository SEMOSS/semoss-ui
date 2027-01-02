import { useTranslation } from "@semoss/i18n";
import { Badge } from "@semoss/ui/badge";

/** Marks an agent that runs outside this platform. */
export const ExternalAgentBadge = () => {
	const { t } = useTranslation("agent");
	return <Badge variant="outline">{t("external.badge")}</Badge>;
};
