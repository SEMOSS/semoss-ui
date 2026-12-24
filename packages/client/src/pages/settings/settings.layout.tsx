import { ShieldCheck } from "lucide-react";
import { Fragment, useEffect, useMemo, useState } from "react";
import {
	matchPath,
	Outlet,
	Link as RouterLink,
	useLocation,
	useParams,
} from "react-router";
import { useSession } from "@semoss/sdk/react";
import { usePlatformTheme } from "@semoss/shared";
import {
	Breadcrumb,
	BreadcrumbItem,
	BreadcrumbLink,
	BreadcrumbList,
	BreadcrumbPage,
	BreadcrumbSeparator,
} from "@semoss/ui/breadcrumb";
import { Button } from "@semoss/ui/button";
import { Label } from "@semoss/ui/label";
import { Switch } from "@semoss/ui/switch";
import { H2, P } from "@semoss/ui/typography";
import { PrivacyPreferenceCenterModal } from "@/components/cookies/privacy-preference-center-modal";
import { SettingsContext } from "@/contexts/settings-context";
import { TeamBulkAccessLink } from "@/features/team-details/team-bulk-access-link";
import { TeamHeader } from "@/features/team-details/team-header";
import { CUSTOM_TEAM_TYPE } from "@/features/team-type/team-type";
import {
	ADMIN_MODE_STORAGE_KEY,
	getStoredAdminMode,
} from "@/hooks/useAdminMode";
import { NavbarHeader } from "../../components/shared/navbar-header";
import { NavbarLeft } from "../../components/shared/navbar-left";
import { SETTINGS_ROUTES } from "./settings.constants";

/**
 * The Settings pages' frame: the breadcrumbs, the page or team header (per the board, a title
 * row with the `H2` and, on the right, the ghost Privacy Center button and the Admin `Switch`,
 * then a 14px muted description up to 976px wide). Supplies
 * admin mode to the pages through the `SettingsContext`.
 */
export const SettingsLayout = () => {
	const { html, cookies } = usePlatformTheme<"client">();
	const isAdmin = useSession((state) => state.user?.isAdmin === true);
	const { id, type } = useParams();
	const { pathname } = useLocation();
	const [privacyCenterOpen, setPrivacyCenterOpen] = useState(false);

	// track the active breadcrumbs
	const [adminMode, setAdminMode] = useState(getStoredAdminMode);

	// if the user is not an admin turn it off
	useEffect(() => {
		if (!isAdmin) {
			setAdminMode(false);
			if (typeof window !== "undefined") {
				window.localStorage.removeItem(ADMIN_MODE_STORAGE_KEY);
			}
		}
	}, [isAdmin]);

	const matchedRoute = useMemo(() => {
		for (const r of SETTINGS_ROUTES) {
			if (matchPath(`/settings/${r.path}`, pathname)) {
				return r;
			}
		}

		return null;
	}, [pathname]);
	const isSettingsIndexRoute = matchedRoute?.path === "";
	const hasPrivacyCenterThemeContent =
		cookies.policies.length > 0 || html.cookieModalBody.trim().length > 0;
	const showPrivacyCenter =
		isSettingsIndexRoute && hasPrivacyCenterThemeContent;

	// a team's page has its own header: the team's name, type, description and actions
	// a team's Bulk Access Management keeps the team's header, as the team's page does
	const isAdminTeamDetail =
		matchedRoute?.path === "team-permissions/:type/:id" ||
		matchedRoute?.path ===
			"team-permissions/:type/:id/bulk-access-management";
	const isTeamDetail =
		isAdminTeamDetail ||
		matchedRoute?.path === "managed-teams/:id" ||
		matchedRoute?.path === "managed-teams/:id/bulk-access-management";
	const isTeamBulkAccess =
		isTeamDetail &&
		matchedRoute?.path.endsWith("/bulk-access-management") === true;

	// the router decodes the params
	const teamId = id || undefined;
	// managed teams are always custom teams, so their path has no type
	const teamType = type || CUSTOM_TEAM_TYPE;

	// force admin mode on admin-only routes for admins (prevents redirect on refresh)
	useEffect(() => {
		if (isAdmin && matchedRoute?.admin && !adminMode) {
			setAdminMode(true);
		}
	}, [isAdmin, matchedRoute?.admin, adminMode]);

	useEffect(() => {
		if (!showPrivacyCenter && privacyCenterOpen) {
			setPrivacyCenterOpen(false);
		}
	}, [showPrivacyCenter, privacyCenterOpen]);

	// persist admin mode for admins
	useEffect(() => {
		if (!isAdmin) {
			return;
		}
		if (typeof window !== "undefined") {
			window.localStorage.setItem(
				ADMIN_MODE_STORAGE_KEY,
				String(adminMode),
			);
		}
	}, [adminMode, isAdmin]);

	if (!matchedRoute) {
		return null;
	}

	const routeHistory = matchedRoute.history ?? [];

	const descriptionText =
		!adminMode || matchedRoute.path !== ""
			? matchedRoute.description
			: matchedRoute.adminDescription;

	return (
		<>
			<NavbarLeft>
				<NavbarHeader logo={matchedRoute.path ? null : undefined} />
			</NavbarLeft>
			<SettingsContext.Provider
				value={{
					adminMode: adminMode,
				}}
			>
				<div className="flex flex-1 flex-col gap-2 pb-8">
					<div className="flex flex-col gap-2">
						{matchedRoute.path && !matchedRoute.ownBreadcrumb && (
							<NavbarLeft>
								<Breadcrumb>
									<BreadcrumbList>
										<BreadcrumbItem>
											<BreadcrumbLink
												render={
													<RouterLink to="/settings" />
												}
											>
												Settings
											</BreadcrumbLink>
										</BreadcrumbItem>
										{routeHistory.map((link, idx) => {
											const linkRoute =
												SETTINGS_ROUTES.find(
													(r) =>
														r.path === link ||
														r.path ===
															link
																.replace(
																	"/<type>",
																	"/:type",
																)
																.replace(
																	"/<id>",
																	"/:id",
																),
												);

											const isLastItem =
												routeHistory.length - 1 === idx;
											// a page under a detail page, such as a team's
											// Bulk Access Management, is named by its own title
											const label = link.endsWith("<id>")
												? id
												: isLastItem
													? matchedRoute.title
													: linkRoute?.title || link;

											const to = link
												.replace(
													"<type>",
													encodeURIComponent(
														type ?? "",
													),
												)
												.replace(
													"<id>",
													encodeURIComponent(
														id ?? "",
													),
												);

											return (
												<Fragment key={link}>
													<BreadcrumbSeparator />
													<BreadcrumbItem>
														{isLastItem ? (
															<BreadcrumbPage>
																{label}
															</BreadcrumbPage>
														) : (
															<BreadcrumbLink
																render={
																	<RouterLink
																		to={to}
																	/>
																}
															>
																{label}
															</BreadcrumbLink>
														)}
													</BreadcrumbItem>
												</Fragment>
											);
										})}
									</BreadcrumbList>
								</Breadcrumb>
							</NavbarLeft>
						)}
						<div className="z-1">
							{(() => {
								const fallbackTitle = matchedRoute.title;
								const headerActions = (
									<>
										{showPrivacyCenter && (
											<Button
												variant="ghost"
												onClick={() =>
													setPrivacyCenterOpen(true)
												}
												data-testid={
													"settingsLayout-privacy-btn"
												}
											>
												Privacy Center
											</Button>
										)}
										{isAdmin && (
											<Label htmlFor="settings-admin-switch">
												<ShieldCheck
													className="size-4"
													aria-hidden="true"
												/>
												Admin
												<Switch
													id="settings-admin-switch"
													checked={adminMode}
													onCheckedChange={
														setAdminMode
													}
													data-testid="settingsLayout-admin-switch"
												/>
											</Label>
										)}
									</>
								);

								if (isTeamDetail && teamId) {
									// the admin's view reads the team through the admin
									// endpoints, so others get no header before the page
									// sends them to their own teams
									if (isAdminTeamDetail && !isAdmin) {
										return null;
									}
									return (
										<TeamHeader
											key={`${teamType}:${teamId}`}
											id={teamId}
											type={teamType}
											admin={isAdminTeamDetail}
											actions={
												<>
													{/* only a custom team's people are managed here */}
													{teamType ===
														CUSTOM_TEAM_TYPE &&
													!isTeamBulkAccess ? (
														<TeamBulkAccessLink
															teamPath={pathname.replace(
																/\/+$/,
																"",
															)}
														/>
													) : null}
													{headerActions}
												</>
											}
										/>
									);
								}

								return (
									<header className="flex flex-col gap-2">
										<div className="flex flex-wrap items-center justify-between gap-3">
											<H2>{fallbackTitle || ""}</H2>
											<div className="flex items-center gap-2">
												{headerActions}
											</div>
										</div>
										{descriptionText ? (
											<P className="text-muted-foreground max-w-244">
												{descriptionText}
											</P>
										) : null}
									</header>
								);
							})()}
						</div>
					</div>
					<Outlet />

					<PrivacyPreferenceCenterModal
						isOpen={showPrivacyCenter && privacyCenterOpen}
						onClose={() => setPrivacyCenterOpen(false)}
					/>
				</div>
			</SettingsContext.Provider>
		</>
	);
};
