import type { ReactCatalogComponent } from "@a2ui/react";
import { semossBadge } from "./semoss-badge";
import { semossCallout } from "./semoss-callout";
import { semossComparisonTable } from "./semoss-comparison-table";
import { semossGrid } from "./semoss-grid";
import { semossHeading } from "./semoss-heading";
import { semossStat } from "./semoss-stat";
import { semossTable } from "./semoss-table";

/**
 * Display components SEMOSS adds to the A2UI basic ones so an agent can summarize results:
 * headings, KPI tiles, tables and callouts. All are read-only and take plain data.
 */
export const SEMOSS_CATALOG_COMPONENTS: ReactCatalogComponent[] = [
	semossHeading,
	semossGrid,
	semossStat,
	semossBadge,
	semossCallout,
	semossTable,
	semossComparisonTable,
];
