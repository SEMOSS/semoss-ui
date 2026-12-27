import { Plus } from "lucide-react";
import { type JSX, useEffect, useState } from "react";
import {
	runPixel,
	useConfig,
	useIteratorPixel,
	usePixel,
} from "@semoss/sdk/react";
import type { Engine } from "@semoss/shared";
import { Button } from "@semoss/ui/button";
import { useDebouncedValue } from "@semoss/ui/hooks/use-debounced-value";
import { useInfiniteScroll } from "@semoss/ui/hooks/use-infinite-scroll";
import { Spinner } from "@semoss/ui/spinner";
import { toast } from "@semoss/ui/toast";
import { P } from "@semoss/ui/typography";
import { formatToDataTestId } from "@semoss/utility/text";
import { setEngineFavorite, setEngineGlobal } from "@/api/engines";
import { EngineGridItem } from "@/components/engine/engine-grid-item";
import { DeleteEntityDialog } from "@/components/shared/delete-entity-dialog";
import { NavbarHeader } from "@/components/shared/navbar-header";
import { NavbarLeft } from "@/components/shared/navbar-left";
import { CatalogEmpty } from "@/features/catalog/catalog-empty";
import { CatalogFilterBox } from "@/features/catalog/catalog-filter-box";
import { CatalogGrid } from "@/features/catalog/catalog-grid";
import { CatalogLayout } from "@/features/catalog/catalog-layout";
import { CatalogSearchBar } from "@/features/catalog/catalog-search-bar";
import { CatalogTabs } from "@/features/catalog/catalog-tabs";
import { useNavigate } from "@/hooks/useNavigate";
import {
	buildAccessFilterParams,
	type CatalogAccessFilter,
	getEngineLabel,
	isOwnerPermission,
} from "@/utility/catalog";

interface EngineIndexPageProps {
	/** What the catalog calls one engine, such as "Model" */
	name: string;
	/** The catalog's path, without a leading slash, such as "model" */
	path: string;
	/** The engine type the catalog lists */
	type: Engine["engine_type"];
	/** The catalog's description, under its title */
	description: string;
}

/**
 * An engine type's catalog: the user's favorite engines, then every engine
 * they can use or discover, with search, filters, sort and infinite scroll.
 */
export const EngineIndexPage: React.FC<EngineIndexPageProps> = ({
	name,
	path,
	type,
	description,
}): JSX.Element => {
	const route = { name, path, type, description };
	const databaseMetaKeys = useConfig(
		(state) => state.config?.databaseMetaKeys ?? [],
	);
	const navigate = useNavigate();

	// get metakeys of the ones we want
	const metaKeys = databaseMetaKeys
		.filter((k) => {
			return (
				k.display_options === "single-checklist" ||
				k.display_options === "multi-checklist" ||
				k.display_options === "single-select" ||
				k.display_options === "multi-select" ||
				k.display_options === "single-typeahead" ||
				k.display_options === "multi-typeahead" ||
				k.display_options === "select-box"
			);
		})
		.map((k) => {
			return k.metakey;
		});

	const [search, setSearch] = useState("");
	const debouncedSearch = useDebouncedValue(search);
	const [sortValue, setSortValue] = useState("ENGINENAME");
	const [sortOrder, setSortOrder] = useState<"ASC" | "DESC">("ASC");
	const [gridStyle, setGridStyle] = useState<"LIST" | "CARD">("LIST");

	const [metaFilters, setMetaFilters] = useState<Record<string, unknown>>({});
	const [access, setAccess] = useState<CatalogAccessFilter[]>([]);
	const [filterKey, setFilterKey] = useState<number>(0);
	const [tab, setTab] = useState<string>("Mine");
	// the access filters apply to what the user can already use
	const accessParams = tab === "Mine" ? buildAccessFilterParams(access) : "";

	const [isDeletingEngine, setIsDeletingEngine] = useState(false);
	const [engineToDelete, setEngineToDelete] = useState<Engine | null>(null);

	const metaKeysDescription = [...metaKeys, "description"];

	const getFavoritedEngines = usePixel<Engine[]>(
		tab === "Mine"
			? `MyEngines(metaKeys = ${JSON.stringify(
					metaKeysDescription,
				)}, metaFilters = [ ${JSON.stringify(metaFilters)} ], ${
					debouncedSearch ? `filterWord=["${debouncedSearch}"], ` : ""
				} ${accessParams}sort=[{"${sortValue}" : "${sortOrder}"}], onlyFavorites=[true], engineTypes=['${route.type}']);`
			: "",
		{
			data: [],
		},
	);

	/**
	 * Get all of the engines with lazy loading
	 */

	const enginePrefix: string =
		tab === "Mine" ? `MyEngines` : "MyDiscoverableEngines";

	const getEngines = useIteratorPixel<Engine[], Engine>(
		(limit, offset) =>
			`${enginePrefix}(metaKeys = ${JSON.stringify(
				metaKeysDescription,
			)}, ${debouncedSearch ? `filterWord=["${debouncedSearch}"], ` : ""} engineTypes=['${route.type}'], ${metaFilters ? `metaFilters=[${JSON.stringify(metaFilters)}],` : ""} ${accessParams}sort=[{"${sortValue}" : "${sortOrder}"}], userT = [true], limit=[${limit}], offset=[${offset}]);`,
		(response) => {
			// if its less than the limit, we know its the end
			if (response.length < 15) {
				return -1;
			}

			return Infinity;
		},
		(response) => {
			return response;
		},
		{
			limit: 15,
		},
		[
			route.type,
			tab,
			debouncedSearch,
			sortValue,
			sortOrder,
			JSON.stringify(metaFilters),
			accessParams,
		],
	);

	/**
	 * Setup infinite scroll for the command list
	 */
	const { setScroll, resetScroll } = useInfiniteScroll({
		disabled: getEngines.isLoading || !getEngines.hasMore || !route.type,
		onNext: () => {
			getEngines.next();
		},
	});

	/**
	 * @desc infinite scroll
	 */
	useEffect(() => {
		const scrollEle = document.querySelector(
			'[data-home-content="true"]',
		) as HTMLDivElement;

		setScroll(scrollEle);

		return () => {
			setScroll(null);
		};
	}, [setScroll]);

	/**
	 * Since this uses the same component for all engine types, we need to reset the search and scroll when the type changes
	 */
	useEffect(() => {
		if (!route.type) {
			return;
		}

		setSearch("");
		setMetaFilters({});
		setAccess([]);
		setSortValue("ENGINENAME");
		setSortOrder("ASC");
		setGridStyle("LIST");
		resetScroll();
	}, [route.type, resetScroll]);

	/**
	 * @name setGlobal
	 * @param engine
	 */
	const setGlobal = async (engine: Engine) => {
		try {
			await setEngineGlobal(
				false,
				engine.engine_id,
				!engine.engine_global,
			);

			// reset it
			getEngines.reset();
			getFavoritedEngines.refresh();
		} catch (error) {
			console.error(error);
			toast.add({ title: "Error updating global status", type: "error" });
		}
	};

	/**
	 * @name setFavorite
	 * @param engine
	 */
	const setFavorite = async (engine: Engine) => {
		// check if is favorited
		const updatedFavorite = !(engine.engine_favorite === 1);

		try {
			await setEngineFavorite(engine.engine_id, updatedFavorite);

			// reset and refresh it
			resetScroll();
			getFavoritedEngines.refresh();
			getEngines.reset();
		} catch (error) {
			console.error(error);
			toast.add({
				title: "Error updating favorite status",
				type: "error",
			});
		}
	};

	/**
	 * @name deleteEngine
	 * @desc confirm deleting an engine
	 */
	const deleteEngine = async () => {
		if (!engineToDelete) {
			return;
		}

		try {
			setIsDeletingEngine(true);

			const response = await runPixel(
				`DeleteEngine(engine=['${engineToDelete.engine_id}']);`,
			);

			const operationType =
				response.pixelReturn?.[0]?.operationType || "";
			const output = response.pixelReturn?.[0]?.output;

			if (operationType.indexOf("ERROR") === -1) {
				toast.add({
					title: `Successfully deleted ${engineToDelete.engine_display_name || engineToDelete.engine_name}`,
					type: "success",
				});
				resetScroll();
				getFavoritedEngines.refresh();
				getEngines.reset();
				setFilterKey((prev) => prev + 1);
			} else {
				toast.add({
					title: String(output || "Failed to delete"),
					type: "error",
				});
			}
		} catch (error) {
			toast.add({ title: String(error), type: "error" });
		} finally {
			setIsDeletingEngine(false);
			setEngineToDelete(null);
		}
	};

	// if there is an error show this
	if (getEngines.isError) {
		return <P>ERROR</P>;
	}

	/**
	 * Handle delete request
	 */
	const handleDeleteRequest = (engine: Engine) => {
		setEngineToDelete(engine);
	};

	// whether a search or filter is narrowing the list, so an empty list offers the way back
	const isNarrowed =
		search !== "" ||
		Object.keys(metaFilters).length > 0 ||
		(tab === "Mine" && access.length > 0);

	const clearNarrowing = () => {
		setSearch("");
		setMetaFilters({});
		setAccess([]);
		setFilterKey((prev) => prev + 1);
		resetScroll();
	};

	// filter out the bookmarked
	const nonBookmarked = getEngines.data.filter(
		(db) =>
			!getFavoritedEngines.data.some(
				(fav) => fav.engine_id === db.engine_id,
			),
	);

	return (
		<>
			<NavbarLeft>
				<NavbarHeader />
			</NavbarLeft>
			<CatalogLayout
				title={`${route.name} Catalog`}
				description={route.description}
				headerActions={
					<Button
						variant="default"
						onClick={() => {
							navigate(`/${route.type.toLowerCase()}/new`);
						}}
						aria-label={`Add ${route.name}`}
						data-testid={formatToDataTestId(
							`engineIndex-add-${route.name}-btn`,
						)}
					>
						<Plus className="size-4" />
						Add {route.name}
					</Button>
				}
				searchBar={
					<CatalogSearchBar
						search={search}
						onSearchChange={setSearch}
						placeholder="Search"
						sortValue={sortValue}
						sortOrder={sortOrder}
						sortOptions={[
							{ value: "ENGINENAME", label: "Name" },
							{ value: "DATECREATED", label: "Date Created" },
						]}
						onSortChange={(value, order) => {
							if (sortOrder === value && sortValue === order) {
								return;
							}

							setSortValue(value);
							setSortOrder(order);
							resetScroll();
							getEngines.reset();
						}}
						showGridStyle={true}
						gridStyle={gridStyle}
						onGridStyleChange={(v) => setGridStyle(v)}
					/>
				}
				tabs={
					<CatalogTabs
						value={tab}
						onValueChange={(val) => setTab(val)}
						tabs={[
							{
								value: "Mine",
								label: `My ${route.name}s`,
								dataTestId: `engineIndexPage-${route.name}s-my-switch`,
							},
							{
								value: "Discoverable",
								label: `Discoverable ${route.name}s`,
								dataTestId: `engineIndexPage-${route.name}s-discoverable-switch`,
							},
						]}
					/>
				}
				filterBox={
					<CatalogFilterBox
						key={filterKey}
						type={route.type}
						filters={metaFilters as Record<string, string[]>}
						onChange={(filters) => setMetaFilters(filters)}
						access={tab === "Mine" ? access : undefined}
						onAccessChange={setAccess}
					/>
				}
			>
				{tab === "Mine" && (
					<>
						{/* Loading State */}
						{getFavoritedEngines.status === "LOADING" &&
						getEngines.isLoading ? (
							<div className="flex flex-col items-center justify-center py-6">
								<Spinner className="size-4" />
							</div>
						) : null}

						{/* Bookmarked Section */}
						{getFavoritedEngines.data.length > 0 && (
							<>
								<p className="text-sm font-medium">
									Bookmarked
								</p>
								<CatalogGrid variant={gridStyle}>
									{getFavoritedEngines.data.map((engine) => (
										<EngineGridItem
											key={engine.engine_id}
											variant={gridStyle}
											path={`/${route.path}/${engine.engine_id}`}
											engine={engine}
											isFavorited={true}
											showFavorite={true}
											showGlobal={true}
											showInfo={false}
											showDelete={isOwnerPermission(
												engine.engine_user_permission,
											)}
											onFavorite={setFavorite}
											onInfo={() => null}
											onGlobalToggle={setGlobal}
											onDelete={handleDeleteRequest}
										/>
									))}
								</CatalogGrid>
							</>
						)}

						{/* All Section Label */}
						{Object.entries(metaFilters).length === 0 &&
							nonBookmarked.length > 0 && (
								<p className="text-sm font-medium">
									All {route.name}s
								</p>
							)}

						{/* All Items */}
						{nonBookmarked.length > 0 && (
							<CatalogGrid
								isLoading={getEngines.isLoading}
								showLoadingMore={nonBookmarked.length > 0}
								variant={gridStyle}
							>
								{nonBookmarked.map((engine) => (
									<EngineGridItem
										key={engine.engine_id}
										variant={gridStyle}
										path={`/${route.path}/${engine.engine_id}`}
										engine={engine}
										isFavorited={
											engine.engine_favorite === 1
										} // should be false
										showFavorite={true}
										showGlobal={true}
										showInfo={false}
										showDelete={isOwnerPermission(
											engine.engine_user_permission,
										)}
										onFavorite={setFavorite}
										onInfo={() => null}
										onGlobalToggle={setGlobal}
										onDelete={handleDeleteRequest}
									/>
								))}
							</CatalogGrid>
						)}

						{/* Empty State */}
						{!getEngines.isLoading &&
							getFavoritedEngines.status !== "LOADING" &&
							nonBookmarked.length === 0 &&
							getFavoritedEngines.data.length === 0 && (
								<CatalogEmpty
									items={`${route.name}s`}
									filtered={isNarrowed}
									onClearFilters={clearNarrowing}
								/>
							)}
					</>
				)}
				{tab === "Discoverable" && (
					<>
						{/* Loading State */}
						{getEngines.isLoading ? (
							<div className="flex flex-col items-center justify-center py-6">
								<Spinner className="size-4" />
							</div>
						) : null}

						{/* All Items */}
						{getEngines.data.length > 0 && (
							<CatalogGrid
								isLoading={getEngines.isLoading}
								showLoadingMore={getEngines.data.length > 0}
								variant={gridStyle}
							>
								{getEngines.data.map((engine) => (
									<EngineGridItem
										key={engine.engine_id}
										variant={gridStyle}
										path={`/${route.path}/${engine.engine_id}`}
										engine={engine}
										isFavorited={
											engine.engine_favorite === 1
										}
										showFavorite={isOwnerPermission(
											engine.engine_user_permission,
										)}
										showGlobal={isOwnerPermission(
											engine.engine_user_permission,
										)}
										showInfo={false}
										showDelete={isOwnerPermission(
											engine.engine_user_permission,
										)}
										onFavorite={setFavorite}
										onInfo={() => null}
										onGlobalToggle={setGlobal}
										onDelete={handleDeleteRequest}
									/>
								))}
							</CatalogGrid>
						)}

						{/* Empty State */}
						{!getEngines.isLoading &&
							getEngines.data.length === 0 && (
								<CatalogEmpty
									items={`${route.name}s`}
									filtered={isNarrowed}
									onClearFilters={clearNarrowing}
								/>
							)}
					</>
				)}

				<DeleteEntityDialog
					open={Boolean(engineToDelete)}
					onOpenChange={(open) => {
						if (!open) {
							setEngineToDelete(null);
						}
					}}
					entityLabel={getEngineLabel(engineToDelete?.engine_type)}
					entityName={
						engineToDelete?.engine_display_name ||
						engineToDelete?.engine_name ||
						"Engine"
					}
					entityId={engineToDelete?.engine_id || ""}
					onConfirm={deleteEngine}
					isLoading={isDeletingEngine}
				/>
			</CatalogLayout>
		</>
	);
};
