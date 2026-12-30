import { useTranslation } from "@semoss/i18n";
import { Alert, AlertDescription } from "@semoss/ui/alert";
import { Button } from "@semoss/ui/button";

/** Props for the `CatalogPickerError` component. */
export interface CatalogPickerErrorProps {
	/** Reads the catalog again. */
	onRetry: () => void;
}

/**
 * Says that a catalog picker could not read its catalog, with a retry, so that
 * a failed read is never taken for a catalog with nothing in it.
 */
export const CatalogPickerError = ({ onRetry }: CatalogPickerErrorProps) => {
	const { t } = useTranslation("mcp");
	return (
		<Alert variant="destructive">
			<AlertDescription>
				{t("selector.loadError")}
				<Button
					type="button"
					variant="outline"
					size="sm"
					onClick={onRetry}
				>
					{t("selector.retry")}
				</Button>
			</AlertDescription>
		</Alert>
	);
};
