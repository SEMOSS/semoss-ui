import { useTranslation } from "@semoss/i18n";
import { H4, P } from "@semoss/ui/typography";

/** The i18n key under `catalog:tabs` for each detail-page tab that has a description. */
const TAB_KEYS: Record<string, string> = {
	Overview: "overview",
	Usage: "usage",
	Ontology: "ontology",
	MCP: "mcp",
	"Activity Log": "activityLog",
	"Access Control": "accessControl",
	"Audit Trail": "auditTrail",
	Settings: "settings",
	SMSS: "smss",
};

/** Props for {@link CatalogTabHeader}. */
export interface CatalogTabHeaderProps {
	/** The tab's name; it is the title, and picks the description. */
	tabName: string;
	/** The catalog's singular name, such as "Model", worked into the description. */
	item: string;
	/** Replaces the generic description when the page has a better one, such as the entry's own. */
	description?: string;
}

/**
 * The title and one muted line that open every tab of a catalog entry's detail page, so each tab
 * starts at the same size and the content follows. A tab with no description shows its title only.
 */
export const CatalogTabHeader = ({
	tabName,
	item,
	description,
}: CatalogTabHeaderProps) => {
	const { t } = useTranslation("catalog");
	const key = TAB_KEYS[tabName];
	const text =
		description ??
		(key ? t(`tabs.${key}`, { item: item.toLowerCase() }) : undefined);

	return (
		<div className="flex flex-col gap-1 pb-1">
			<H4>{tabName}</H4>
			{text ? (
				<P className="text-muted-foreground max-w-prose text-sm">
					{text}
				</P>
			) : null}
		</div>
	);
};
