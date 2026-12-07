import { createContext } from "react";

/** A column whose edit dialog a card's edit button opens. */
export type MetamodelColumnEdit = {
	/** The table's node id */
	nodeId: string;
	/** The column's id */
	columnId: string;
	/** Its name */
	name: string;
	/** Its data type */
	type: string;
	/** Its type as the database names it */
	rawType?: string;
	/** Its description */
	description?: string;
	/** Its logical names */
	logicalNames?: string[];
};

/** A table whose edit dialog its card's edit button opens. */
export type MetamodelTableEdit = {
	/** The table's node id */
	nodeId: string;
	/** Its name */
	name: string;
	/** Its description */
	description?: string;
};

/** A column whose details a card's details button opens. */
export type MetamodelColumnDetails = {
	/** The table's node id */
	nodeId: string;
	/** The table's name */
	tableName: string;
	/** The column's id */
	columnId: string;
	/** Its name */
	name: string;
	/** Its data type */
	type: string;
	/** Its type as the database names it */
	physicalType?: string;
	/** Its description */
	description?: string;
	/** Its logical names */
	logicalNames?: string[];
};

/**
 * What every table card on a metamodel canvas reads: the selection, the
 * search, and the actions its buttons run. The cards read these here rather
 * than from their own data, so a card's data stays what its owner passed in.
 */
export type MetamodelContextType = {
	/** ID of the selected node */
	selectedNodeId: string | null;
	/** Selected a new node by Id */
	onSelectNodeId: (id: string) => void;
	/** Search text used for metadata highlighting */
	searchTerm?: string;
	/** Boolean to determine if metamodel is interactive aka editable */
	isInteractive: boolean;
	/** update metamodel state */
	updateData: (nodeData: unknown, action: string) => void;
	/** Whether the tables and their columns have edit buttons */
	isEditable: boolean;
	/** Opens a column's edit dialog, when the tables can be edited */
	openEditForColumn?: (column: MetamodelColumnEdit) => void;
	/** Opens a table's edit dialog, when the tables can be edited */
	openEditTable?: (table: MetamodelTableEdit) => void;
	/** Opens a column's details; each column has a details button when set */
	openViewColumnMetadata?: (column: MetamodelColumnDetails) => void;
	/**
	 * Whether tables are drawn as summaries, name and column count, when
	 * zoomed out, which a large metamodel does so that zooming out never draws
	 * thousands of full cards
	 */
	drawsSummaries: boolean;
};

/**
 * Context
 */
export const MetamodelContext = createContext<MetamodelContextType>(undefined);
