import { Blocks, SlidersHorizontal } from "lucide-react";
import { observer } from "mobx-react-lite";
import { useEffect, useMemo, useState } from "react";
import { runPixel } from "@semoss/sdk/react";
import { Badge } from "@semoss/ui/badge";
import { Button } from "@semoss/ui/button";
import {
	Dialog,
	DialogContent,
	DialogFooter,
	DialogHeader,
	DialogTitle,
} from "@semoss/ui/dialog";
import { Popover, PopoverTrigger } from "@semoss/ui/popover";
import { Separator } from "@semoss/ui/separator";
import { Skeleton } from "@semoss/ui/skeleton";
import { Tabs, TabsList, TabsTrigger } from "@semoss/ui/tabs";
import { toast } from "@semoss/ui/toast";
import { Tooltip, TooltipContent, TooltipTrigger } from "@semoss/ui/tooltip";
import { H3 } from "@semoss/ui/typography";
import { AddBlocksMenuCard } from "@/components/designer";
import { AddClientBlockModal } from "@/components/designer/add-client-block-modal";
import { Panel } from "@/components/workspace";
import { SECTION_ORDER } from "../menus/default-menu";
import type {
	BlockLocalStorageData,
	DesignerMenuItem,
	FilterCategory,
} from "../menus/menu-types";
import { BlocksMenuPanelFilterMenu } from "./BlocksMenuPanelFilterMenu";
import { PanelEmptyState } from "./panel-empty-state";
import { PanelSearch } from "./panel-search";

type MODE = "COMMUNITY" | "SYSTEM";
type CommunityBlockItem = DesignerMenuItem & { id?: string };

interface AddBlocksMenuProps {
	/** Items to add to show in the menu.  */
	items: DesignerMenuItem[];

	name?: string;
}

const defaultSection = "Miscellaneous";

/**
 * Add Blocks to the UI
 */
export const BlocksMenuPanel = observer((props: AddBlocksMenuProps) => {
	const { items } = props;
	const [search, setSearch] = useState("");
	const [communityBlock, setCommunityBlock] = useState<CommunityBlockItem[]>(
		[],
	);
	const [loading, setLoading] = useState(false);
	const [deleteDialogOpen, setDeleteDialogOpen] = useState(false);
	const [deleteBlockId, setDeleteBlockId] = useState<string | null>(null);
	const [editItem, setEditItem] = useState<{
		blockId: string;
		item: DesignerMenuItem;
	} | null>(null);
	const [mode, setMode] = useState<MODE>("SYSTEM");

	const [filterMenuOpen, setFilterMenuOpen] = useState(false);
	const [filterCategoryMap, setFilterCategoryMap] = useState<
		Record<string, FilterCategory>
	>({});

	const anyEnabledFilter = useMemo(
		() =>
			Object.values(filterCategoryMap).some(
				(category) => category.enabled,
			),
		[filterCategoryMap],
	);

	/**
	 * TODO: REPLACE WITH A CALL TO THE BACKEND
	 */
	const getClientBlocks = async () => {
		setLoading(true);
		await runPixel("GetClientBlocks()").then((res) => {
			const { pixelReturn, errors } = res;
			if (errors.length) {
				toast.add({ title: errors.join(""), type: "error" });
				setLoading(false);
			} else {
				const { output } = pixelReturn[0];
				setCommunityBlock(output as CommunityBlockItem[]);
				setLoading(false);
			}
		});
	};

	/**
	 * Deletes a block by its ID and closes the confirmation dialog.
	 *
	 * @param blockId - The unique identifier of the block to be deleted.
	 */
	const deleteBlock = (blockId: string) => {
		setCommunityBlock(communityBlock.filter((item) => item.id !== blockId));
		runPixel(
			`AdminDeleteBlock(blockId = "${blockId}", hardDelete = true)`,
		).then((res) => {
			const { errors } = res;
			if (errors.length || !res.pixelReturn[0].output) {
				toast.add({
					title: errors.join("") ?? "Error deleting block",
					type: "error",
				});
			} else {
				toast.add({
					title: "Block deleted successfully",
					type: "success",
				});
			}
		});
		setDeleteDialogOpen(false);
		setDeleteBlockId(null);
	};

	/**
	 * Open the delete modal
	 */
	const handleOnTrashClick = (blockId: string, _blockName: string) => {
		setDeleteBlockId(blockId);
		setDeleteDialogOpen(true);
	};

	const handleOnEditClick = (blockId: string, item: DesignerMenuItem) => {
		setEditItem({ blockId, item });
	};

	// biome-ignore lint/correctness/useExhaustiveDependencies: TODO
	const sortedItems = useMemo(() => {
		// Use community Block when mode is COMMUNITY otherwise use items from the props
		const dataToProcess = mode === "COMMUNITY" ? communityBlock : items;
		const sectionRecord: Record<string, DesignerMenuItem[]> = {};
		const newSectionOrder: string[] = [...SECTION_ORDER];
		// Group items by section
		dataToProcess.forEach((item) => {
			const currentSection = item.section ?? defaultSection;
			if (newSectionOrder.indexOf(currentSection) === -1)
				newSectionOrder.push(currentSection);
			if (!sectionRecord[currentSection])
				sectionRecord[currentSection] = [];
			sectionRecord[currentSection].push(item);
		});

		// Sort sections based on sectionOrder
		return newSectionOrder
			.map((section) => {
				const sectionItems = sectionRecord[section] || [];
				return sectionItems.sort((a, b) =>
					a.name.toLowerCase().localeCompare(b.name.toLowerCase()),
				);
			})
			.filter((section) => section.length > 0);
	}, [items, mode, communityBlock, SECTION_ORDER]);

	// get the rendered items
	const renderedItems: DesignerMenuItem[][] = useMemo(() => {
		// calculate whether any sections are being filtered
		const anySectionFilter = Object.values(filterCategoryMap).some(
			(filter) => filter.type === "SECTION" && filter.enabled,
		);

		// room to improve this logic in the future, but for now just keep 6 most used blocks
		const localStorageMap: Record<string, BlockLocalStorageData> =
			JSON.parse(
				localStorage.getItem("blocks--frequently-used") ?? "{}",
			) ?? {};
		const mostUsedSet = Object.values(localStorageMap)
			.filter((item) => item.use_count)
			.sort((a, b) => a.use_count - b.use_count)
			.slice(0, 6)
			.reduce((acc, curr) => {
				acc.add(curr.widget);
				return acc;
			}, new Set<string>());

		// filter out sections
		const selectSectionItems = (
			sectionItems: DesignerMenuItem[],
		): DesignerMenuItem[] => {
			if (filterCategoryMap[sectionItems[0].section]?.enabled) {
				// this section is a selected filter; show all of its items
				return sectionItems;
			} else if (filterCategoryMap["Most Used Components"]?.enabled) {
				// "Most Used Components" is enabled; return this section's items if they are in most used
				return sectionItems.filter((item) =>
					mostUsedSet.has(item.json.widget),
				);
			} else if (anySectionFilter) {
				// There are section filters applied, but this section is not selected, return nothing
				return [];
			} else {
				// There are no filters applied, return everything
				return sectionItems;
			}
		};
		const filteredItems = sortedItems
			.map(selectSectionItems)
			.filter((sectionItems) => sectionItems.length);

		if (!search) {
			return filteredItems;
		}

		const s = search.replace(/[^a-z0-9]/gi, "").toLowerCase();

		return (
			filteredItems
				.map((sectionItems) =>
					// pattern match on s
					sectionItems.filter((item) =>
						item.name
							.replace(/[^a-z0-9]/gi, "")
							.toLowerCase()
							.includes(s),
					),
				)
				// only include sections that have remaining blocks
				.filter((sectionItems) => sectionItems.length)
		);
	}, [sortedItems, search, filterCategoryMap]);

	useEffect(() => {
		setFilterCategoryMap(() => {
			const uniqueSectionMap = items.reduce(
				(acc, curr) => {
					acc[curr.section] = true;
					return acc;
				},
				{} as Record<string, boolean>,
			);
			const sortedSections = Object.keys(uniqueSectionMap).sort();
			return sortedSections.reduce(
				(acc, curr) => {
					acc[curr] = {
						id: curr,
						enabled: false,
						type: "SECTION",
					} satisfies FilterCategory;
					return acc;
				},
				{
					"Most Used Components": {
						id: "Most Used Components",
						enabled: false,
						type: "MOST_USED_COMPONENTS",
					} satisfies FilterCategory,
				} as Record<string, FilterCategory>,
			);
		});
	}, [items]);

	const isCommunity = mode === "COMMUNITY";

	return (
		<Panel
			actions={
				<div className="flex w-full flex-col gap-2 px-2 py-2">
					<PanelSearch
						value={search}
						onChange={setSearch}
						trailing={
							<Popover
								open={filterMenuOpen}
								onOpenChange={setFilterMenuOpen}
							>
								<Tooltip>
									<TooltipTrigger
										render={
											<PopoverTrigger
												render={
													<Button
														type="button"
														variant="ghost"
														size="icon-sm"
														aria-label="Filter blocks"
													/>
												}
											/>
										}
									>
										<Badge
											variant={
												anyEnabledFilter
													? "default"
													: "outline"
											}
											className="p-0.5"
										>
											<SlidersHorizontal
												className="size-4"
												aria-hidden="true"
											/>
										</Badge>
									</TooltipTrigger>
									<TooltipContent>
										Filter blocks
									</TooltipContent>
								</Tooltip>
								<BlocksMenuPanelFilterMenu
									categoryMap={filterCategoryMap}
									setCategoryMap={setFilterCategoryMap}
									onClose={() => setFilterMenuOpen(false)}
								/>
							</Popover>
						}
					/>
					<Tabs
						value={mode}
						onValueChange={(val) => {
							setMode(val as MODE);
							if (val === "COMMUNITY") {
								getClientBlocks();
							}
						}}
						className="w-full"
					>
						<TabsList
							size="sm"
							className="grid w-full grid-cols-2 gap-0.5"
						>
							<TabsTrigger
								value="SYSTEM"
								className="w-full max-w-full min-w-0 flex-none"
							>
								<span
									className="block w-full overflow-hidden text-center text-ellipsis whitespace-nowrap"
									title="System Blocks"
								>
									System Blocks
								</span>
							</TabsTrigger>
							<TabsTrigger
								value="COMMUNITY"
								className="w-full max-w-full min-w-0 flex-none"
							>
								<span
									className="block w-full overflow-hidden text-center text-ellipsis whitespace-nowrap"
									title="Community Blocks"
								>
									Community Blocks
								</span>
							</TabsTrigger>
						</TabsList>
					</Tabs>
				</div>
			}
		>
			<div
				style={{
					flex: 1,
					minHeight: 0,
					overflowY: "auto",
					overflowX: "hidden",
				}}
				className="h-full pb-4"
			>
				{renderedItems.length ? (
					renderedItems.map((sectionItems, index) => (
						<div
							key={sectionItems[0].section ?? defaultSection}
							className="w-full"
						>
							{index > 0 && (
								<div className="pt-2">
									<Separator />
								</div>
							)}
							<div className="px-2 pt-2 pb-1.5">
								<H3 className="text-foreground text-xs leading-4 font-semibold">
									{sectionItems[0].section ?? defaultSection}
								</H3>
							</div>
							<div className="w-full">
								<div className="grid w-full grid-cols-[repeat(auto-fit,minmax(160px,1fr))] gap-2 px-2">
									{sectionItems.map((block) => (
										<div key={block.name}>
											<AddBlocksMenuCard
												item={block}
												isCommunity={isCommunity}
												handleOnTrashClick={
													handleOnTrashClick
												}
												handleOnEditClick={
													handleOnEditClick
												}
											/>
										</div>
									))}
								</div>
							</div>
						</div>
					))
				) : (
					<div className="p-4">
						{loading ? (
							<div className="grid w-full grid-cols-[repeat(auto-fit,minmax(160px,1fr))] gap-2 px-2">
								{[1, 2, 3].map((n) => (
									<Skeleton
										key={n}
										className="aspect-square w-full"
									/>
								))}
							</div>
						) : (
							<PanelEmptyState
								icon={Blocks}
								message={
									search
										? "No blocks match your search"
										: "No blocks available"
								}
							/>
						)}
					</div>
				)}
			</div>
			<Dialog
				open={deleteDialogOpen}
				onOpenChange={(open) => {
					setDeleteDialogOpen(open);
					if (!open) {
						setDeleteBlockId(null);
					}
				}}
			>
				<DialogContent aria-describedby={undefined}>
					<DialogHeader>
						<DialogTitle className="text-base leading-6 font-medium">
							Delete Selected Block?
						</DialogTitle>
					</DialogHeader>
					<div className="px-2 py-2">
						<p className="text-muted-foreground text-sm">
							You will permanently remove the block from the
							community block section.
						</p>
					</div>
					<DialogFooter>
						<Button
							variant="ghost"
							onClick={() => {
								setDeleteDialogOpen(false);
								setDeleteBlockId(null);
							}}
						>
							Cancel
						</Button>
						<Button
							variant="destructive"
							onClick={() => {
								if (deleteBlockId) {
									deleteBlock(deleteBlockId);
								}
							}}
						>
							Delete
						</Button>
					</DialogFooter>
				</DialogContent>
			</Dialog>

			{editItem ? (
				<AddClientBlockModal
					isOpen={true}
					onClose={() => setEditItem(null)}
					selected={editItem.blockId}
					isEdit={true}
					block_json={editItem.item}
				/>
			) : null}
		</Panel>
	);
});
