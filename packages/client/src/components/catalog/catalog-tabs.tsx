import { Tabs, TabsList, TabsTrigger } from "@semoss/ui/tabs";
import { formatToDataTestId } from "@semoss/utility/text";

interface CatalogTabsProps {
	/** Current active tab value */
	value: string;
	/** Callback when tab changes */
	onValueChange: (value: string) => void;
	/** Available tab options */
	tabs: {
		value: string;
		label: string;
		dataTestId: string;
	}[];
}

/**
 * The catalog's tab switch (mine, discoverable, system): a bare `sm` Tabs track above the list,
 * per the board.
 */
export const CatalogTabs = ({
	value,
	onValueChange,
	tabs,
}: CatalogTabsProps) => {
	return (
		<div className="flex flex-row flex-wrap items-center justify-between gap-2">
			<Tabs value={value} onValueChange={onValueChange}>
				<TabsList size="sm">
					{tabs.map((tab) => (
						<TabsTrigger
							key={tab.value}
							value={tab.value}
							data-testid={formatToDataTestId(tab.dataTestId)}
						>
							{tab.label}
						</TabsTrigger>
					))}
				</TabsList>
			</Tabs>
		</div>
	);
};
