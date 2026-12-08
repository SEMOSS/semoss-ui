import { createContext } from "react";
import type { Role } from "@semoss/sdk";
import type { CatalogDependencyRow, Engine } from "@semoss/shared";
import type { ENGINE_TYPES } from "@/types";

/** The engine an engine route shows, as `EngineLayout` reads it. */
export type EngineContextType = {
	/** Type of the engine */
	type: ENGINE_TYPES;

	/** Catalog information */
	catalog: {
		/** Name of the catalog */
		name: string;

		/** Path to the catalog */
		path: string;
	};

	/** Current Engine */
	engine: Engine;

	/** Current Permission */
	permission: Role;

	/**
	 * The engine's direct dependencies, automatic and manual, one row per
	 * target and role (see `useCatalogItem`)
	 */
	dependencies: CatalogDependencyRow[];

	/**
	 * Reads the engine, its permission and its dependencies again. The page
	 * stays mounted under the app's loading overlay until all three arrive, so
	 * call it after anything that changes them, dependencies included.
	 */
	refresh: () => void;

	/** Merges fields into the loaded engine without reloading it */
	update: (values: Partial<Engine>) => void;
};

/** Provides the engine to the routes below `EngineLayout`. */
export const EngineContext = createContext<EngineContextType | undefined>(
	undefined,
);
