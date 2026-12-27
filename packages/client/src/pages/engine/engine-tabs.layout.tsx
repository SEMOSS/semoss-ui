import { ChevronRightIcon, SquareArrowOutUpRightIcon } from "lucide-react";
import { useMemo, useState } from "react";
import { Link, matchPath, Navigate, Outlet, useLocation } from "react-router";
import type { Role } from "@semoss/sdk";
import { useSessionInsight } from "@semoss/sdk/react";
import { EngineSubtypeIcon, LayoutEntityHeader } from "@semoss/shared";
import {
	Breadcrumb,
	BreadcrumbItem,
	BreadcrumbLink,
	BreadcrumbList,
	BreadcrumbPage,
	BreadcrumbSeparator,
} from "@semoss/ui/breadcrumb";
import { Button } from "@semoss/ui/button";
import { Tabs, TabsList, TabsTrigger } from "@semoss/ui/tabs";
import { setEngineDisplayName } from "@/api/engines";
import { EngineAccessButton } from "@/components/engine/engine-access-button";
import { NavbarHeader } from "@/components/shared/navbar-header";
import { NavbarLeft } from "@/components/shared/navbar-left";
import { CatalogTabHeader } from "@/features/catalog/catalog-tab-header";
import { EngineActionsMenu } from "@/features/engine-actions/engine-actions-menu";
import { MyAccessRequestNotice } from "@/features/my-access-request/my-access-request-notice";
import { useMyAccessRequest } from "@/features/my-access-request/use-my-access-request";
import { MyUsageLimitButton } from "@/features/usage-limit-path/my-usage-limit-button";
import { useEngine } from "@/hooks/useEngine";
import { useNavigate } from "@/hooks/useNavigate";

interface EngineTabsLayoutProps {
	/** Tabs to show, in order; each is shown only to the roles it allows */
	tabs: {
		/** Name of the specific page */
		name: string;

		/** Path of the specific page */
		path: string;

		/** Restrict to certain roles */
		restrict: Role[];
	}[];
}

/**
 * An engine's page: the breadcrumbs, the engine's header and actions, and the
 * tabs the viewer may open, with the open tab below. A path that matches no
 * visible tab goes to the first one.
 */
export const EngineTabsLayout: React.FC<EngineTabsLayoutProps> = ({ tabs }) => {
	const { pathname } = useLocation();
	const navigate = useNavigate();
	const { catalog, engine, permission, type, update } = useEngine();
	const { insightId } = useSessionInsight();
	const accessRequest = useMyAccessRequest(
		"ENGINE",
		engine.engine_id,
		permission !== "OWNER",
	);
	const [isRequestOpen, setIsRequestOpen] = useState(false);
	const enginePath = `${catalog.path}/${engine.engine_id}`;

	// get the visible tabs based on permission
	const visibleTabs = useMemo(() => {
		// get the routes based on permission
		return tabs.filter((tab) => {
			if (!tab.restrict || tab.restrict.length === 0) {
				return true;
			}
			if (!permission) {
				return false;
			}
			return tab.restrict.includes(permission);
		});
	}, [tabs, permission]);

	/**
	 * Gets active tab
	 * @returns index of selectedTab
	 */
	const activeTabIdx: number = useMemo(() => {
		for (
			let tabIdx = 0, tabLen = visibleTabs.length;
			tabIdx < tabLen;
			tabIdx++
		) {
			const tab = visibleTabs[tabIdx];
			const tabPath = tab.path ? `${enginePath}/${tab.path}` : enginePath;

			if (
				matchPath({ path: tabPath, end: true }, pathname) ||
				// Keep tabs with nested routes (e.g. settings/*) highlighted;
				// skip the Overview tab ("") or it would match every path.
				(tab.path !== "" && matchPath(`${tabPath}/*`, pathname))
			) {
				return tabIdx;
			}
		}

		return -1;
	}, [visibleTabs, enginePath, pathname]);

	/**
	 * Save the engine's new display name and show it in place
	 */
	const handleRename = async (name: string) => {
		await setEngineDisplayName(insightId, engine.engine_id, name);
		update({ engine_display_name: name });
	};

	if (activeTabIdx === -1 && visibleTabs.length > 0) {
		const firstTabPath = visibleTabs[0].path;
		return (
			<Navigate
				to={firstTabPath ? `${enginePath}/${firstTabPath}` : enginePath}
				replace
			/>
		);
	}

	return (
		<>
			<NavbarLeft>
				<NavbarHeader logo={null} />
				<Breadcrumb>
					<BreadcrumbList>
						<BreadcrumbItem>
							<BreadcrumbLink render={<Link to={catalog.path} />}>
								{catalog.name} Catalog
							</BreadcrumbLink>
						</BreadcrumbItem>
						<BreadcrumbSeparator>
							<ChevronRightIcon />
						</BreadcrumbSeparator>
						<BreadcrumbItem>
							<BreadcrumbPage
								title={
									engine.engine_display_name ||
									engine.engine_name
								}
							>
								{engine.engine_display_name ||
									engine.engine_name}
							</BreadcrumbPage>
						</BreadcrumbItem>
					</BreadcrumbList>
				</Breadcrumb>
			</NavbarLeft>
			<div className="flex flex-col gap-5">
				<div className="flex w-full flex-col items-start gap-4">
					<LayoutEntityHeader
						icon={
							<EngineSubtypeIcon
								engineType={type}
								engineSubtype={engine.engine_subtype}
								alt=""
								className="size-full object-contain"
							/>
						}
						name={engine.engine_display_name || engine.engine_name}
						id={engine.engine_id}
						copyLabel={`Copy ${catalog.name} ID`}
						nameTestId="Title"
						idTestId={`engineHeader-${catalog.name}-id`}
						copyTestId={`engineHeader-copy-${catalog.name}-id-btn`}
						onRename={
							permission === "OWNER" ? handleRename : undefined
						}
						renameLabel={`Rename ${catalog.name}`}
						actions={
							<>
								<EngineAccessButton
									request={accessRequest.request}
									isRequestLoading={accessRequest.isLoading}
									open={isRequestOpen}
									onOpenChange={setIsRequestOpen}
									onSuccess={accessRequest.refresh}
								/>

								<EngineActionsMenu />
								{/* anyone who can use a model can see their own limit on it */}
								{type === "MODEL" &&
								permission !== "DISCOVERABLE" ? (
									<MyUsageLimitButton
										engineId={engine.engine_id}
										modelName={
											engine.engine_display_name ||
											engine.engine_name
										}
									/>
								) : null}
								{(permission === "OWNER" ||
									permission === "EDIT" ||
									permission === "READ_ONLY") && (
									<Button
										variant="default"
										data-testid="engine-tabs-layout--open-btn"
										render={
											<Link
												to={`${enginePath}/workbench`}
											/>
										}
										nativeButton={false}
									>
										<SquareArrowOutUpRightIcon className="size-4" />
										Workbench
									</Button>
								)}
							</>
						}
					/>
				</div>
				{accessRequest.request ? (
					<MyAccessRequestNotice
						request={accessRequest.request}
						noun={catalog.name.toLowerCase()}
						onChange={() => setIsRequestOpen(true)}
						onWithdraw={accessRequest.withdraw}
					/>
				) : null}
				{visibleTabs.length > 0 && (
					<Tabs
						value={
							activeTabIdx !== -1
								? visibleTabs[activeTabIdx].path
								: undefined
						}
					>
						<div className="w-full overflow-x-auto">
							{/* Page navigation: an underline strip that scrolls, never wraps, so the content below keeps its place. */}
							<TabsList
								variant="line"
								className="w-max min-w-full justify-start"
							>
								{visibleTabs.map((t) => (
									<TabsTrigger
										key={t.path}
										value={t.path}
										className="flex-none"
										onClick={() =>
											navigate(
												t.path
													? `${enginePath}/${t.path}`
													: enginePath,
											)
										}
										data-testid={`engineLayout-${t.name}-tab`}
									>
										{t.name}
									</TabsTrigger>
								))}
							</TabsList>
						</div>
					</Tabs>
				)}
				{activeTabIdx !== -1 &&
				// the model overview opens with its own description as the line under the title
				!(type === "MODEL" && visibleTabs[activeTabIdx].path === "") ? (
					<CatalogTabHeader
						tabName={visibleTabs[activeTabIdx].name}
						item={catalog.name}
					/>
				) : null}
				<Outlet />
			</div>
		</>
	);
};
