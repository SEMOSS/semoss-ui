import { ChevronRightIcon, SquareArrowOutUpRightIcon } from "lucide-react";
import { useMemo, useState } from "react";
import { Link, matchPath, Navigate, Outlet, useLocation } from "react-router";
import { useTranslation } from "@semoss/i18n";
import type { Role } from "@semoss/sdk";
import { useSessionInsight } from "@semoss/sdk/react";
import { EngineSubtypeIcon, EntityHeader } from "@semoss/shared";
import {
	Breadcrumb,
	BreadcrumbItem,
	BreadcrumbLink,
	BreadcrumbList,
	BreadcrumbPage,
	BreadcrumbSeparator,
	Button,
	Tabs,
	TabsList,
	TabsTrigger,
} from "@semoss/ui/next";
import { setEngineDisplayName } from "@/api/engines";
import { EngineAccessButton } from "@/components/engine/engine-access-button";
import { NavbarHeader } from "@/components/shared/navbar-header";
import { NavbarLeft } from "@/components/shared/navbar-left";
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
	const { t } = useTranslation("resourceBugs");
	const bugsLabel = t("tab");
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
		const allowedTabs = tabs.filter((tab) => {
			if (!tab.restrict || tab.restrict.length === 0) {
				return true;
			}
			if (!permission) {
				return false;
			}
			return tab.restrict.includes(permission);
		});
		return permission === "OWNER"
			? [
					...allowedTabs,
					{ name: bugsLabel, path: "bugs", restrict: ["OWNER"] },
				]
			: allowedTabs;
	}, [tabs, permission, bugsLabel]);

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
							<BreadcrumbLink asChild>
								<Link to={catalog.path}>
									{catalog.name} Catalog
								</Link>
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
			<div className="flex flex-col gap-4">
				<div className="flex w-full flex-col items-start gap-4 p-0">
					<EntityHeader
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
										asChild
									>
										<Link to={`${enginePath}/workbench`}>
											<SquareArrowOutUpRightIcon className="size-4" />
											Workbench
										</Link>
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
				<div className="bg-muted flex flex-col rounded-lg">
					{visibleTabs.length > 0 && (
						<div>
							<Tabs
								value={
									activeTabIdx !== -1
										? visibleTabs[activeTabIdx].path
										: undefined
								}
								className="gap-0 bg-transparent"
							>
								<div className="w-full overflow-x-auto md:w-4/5">
									<TabsList className="w-max flex-nowrap gap-2">
										{visibleTabs.map((t) => (
											<TabsTrigger
												key={t.path}
												value={t.path}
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
						</div>
					)}
					<div className="bg-card w-full p-4">
						<Outlet />
					</div>
				</div>
			</div>
		</>
	);
};
