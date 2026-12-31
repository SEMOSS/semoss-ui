import { createComponentImplementation } from "@a2ui/react";
import { TabsApi } from "@a2ui/web_core/v1_0";
import { useTranslation } from "@semoss/i18n";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@semoss/ui/tabs";
import { toDisplayText } from "@semoss/utility/text";
import { childKey, renderChild } from "../catalog/catalog-children";
import type { A2uiComponentProps } from "../catalog/catalog-types";
import { withWeight } from "../catalog/catalog-weight";

const api = {
	...TabsApi,
	schema: TabsApi.schema.pick({ weight: true, tabs: true }),
};

function TabsEntry({ props, buildChild }: A2uiComponentProps<typeof api>) {
	const { t } = useTranslation("a2ui");
	const tabs = (props.tabs ?? []).map((tab, index) => ({
		key: childKey(tab.child),
		title:
			toDisplayText(tab.title) || t("untitledTab", { number: index + 1 }),
		child: tab.child,
	}));

	return (
		<Tabs defaultValue={tabs[0]?.key} className="w-full min-w-0">
			<TabsList className="h-auto flex-wrap">
				{tabs.map((tab) => (
					<TabsTrigger key={tab.key} value={tab.key}>
						{tab.title}
					</TabsTrigger>
				))}
			</TabsList>
			{tabs.map((tab) => (
				<TabsContent key={tab.key} value={tab.key} className="pt-3">
					{renderChild(buildChild, tab.child)}
				</TabsContent>
			))}
		</Tabs>
	);
}

/** The `Tabs` catalog entry. */
export const basicTabs = createComponentImplementation(
	api,
	withWeight(TabsEntry),
);
