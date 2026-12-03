import { useCatalogDependencyWarning } from "./use-catalog-dependency-warning";

interface CatalogDependencyWarningProps {
	/** The owner's id */
	catalogId: string;
}

/**
 * Warns once when the user lacks access to any of an engine's or a project's
 * dependencies. Renders nothing; it exists so a page can run the check inside
 * the `InsightProvider` it renders.
 */
export const CatalogDependencyWarning = ({
	catalogId,
}: CatalogDependencyWarningProps) => {
	useCatalogDependencyWarning({ catalogId });
	return null;
};
