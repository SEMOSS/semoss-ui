import { ExternalLink } from "lucide-react";
import { Link, useSearchParams } from "react-router";
import { useConfig } from "@semoss/sdk/react";
import { PermissionsGuideButton } from "@semoss/shared";
import { buttonVariants } from "@semoss/ui/button";
import { surfaceVariants } from "@semoss/ui/surface";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@semoss/ui/tabs";
import { H3, Muted } from "@semoss/ui/typography";
import { cn } from "@semoss/ui/utils";
import { formatLocalDateTime } from "@semoss/utility/date";
import { PendingMembersTable } from "@/components/settings/pending-members-table";
import { SettingsTiles } from "@/components/settings/settings-tiles";
import { UpdateSMSS } from "@/components/settings/update-smss";
import { ResourceId } from "@/components/shared/resource-id";
import { ResourceAuditTrail } from "@/features/audit-trail/resource-audit-trail";
import { BulkAccessManagement } from "@/features/bulk-access-management/bulk-access-management";
import { useAdminResourceName } from "@/features/bulk-access-management/use-admin-resource-name";
import { EffectivePermissions } from "@/features/effective-permissions/effective-permissions";
import { EngineEnginesTable } from "@/features/engine-engine-permissions/engine-engines-table";
import { GrantedAppsTable } from "@/features/granted-apps/granted-apps-table";
import { ModelUsageLimitsCard } from "@/features/model-usage-limits/model-usage-limits-card";
import { ReceivedPermissionsTable } from "@/features/received-permissions/received-permissions-table";
import { getResourcePagePath } from "@/utility/catalog";
import { GovernanceResourceIcon } from "./governance-resource-icon";
import { GOVERNANCE_NOUNS, type GovernanceType } from "./governance-types";
import type { GovernanceResource } from "./use-governance-resources";

/** A tab of the details, and which resources have it. */
interface GovernanceTab {
	/** The tab's value, kept in the address as `tab` */
	value: string;
	/** The tab's label */
	label: string;
	/** Whether a resource of this type has the tab */
	isAvailable?: (entry: GovernanceType) => boolean;
}

const TABS: readonly GovernanceTab[] = [
	{ value: "access", label: "Access" },
	{ value: "delegates", label: "Delegates" },
	{ value: "effective-permissions", label: "Effective Permissions" },
	{
		value: "usage-limits",
		label: "Usage Limits",
		isAvailable: (entry) => entry.type === "MODEL",
	},
	{ value: "requests", label: "Requests" },
	{ value: "visibility", label: "Visibility" },
	{ value: "audit-trail", label: "Audit Trail" },
	{ value: "smss", label: "SMSS" },
];

interface GovernanceResourceDetailsProps {
	/** The resource's type */
	entry: GovernanceType;
	/** The resource's id */
	resourceId: string;
	/** The resource as the list read it, once it has */
	resource?: GovernanceResource;
	/** Called once the resource is deleted */
	onDeleted: () => void;
}

/**
 * Everything about one project or engine for an admin: who can use it, with
 * changes for many people staged and saved together, its delegates (the apps,
 * agents and engines it gives a permission to, and what it can use itself),
 * its effective permissions, a model's usage limits, and its requests,
 * visibility, audit trail and SMSS. The tab is kept in the address, so a link
 * opens it. Per the board it is one `rounded-3xl` card panel: a header with the 52px
 * icon, the name (`text-lg` 500), the mono id and a "Type · Created by · date" meta line, the
 * guide to permissions and an outline Open, then a bare `sm` tab track, each divided by a
 * `border` rule.
 */
export const GovernanceResourceDetails = ({
	entry,
	resourceId,
	resource,
	onDeleted,
}: GovernanceResourceDetailsProps) => {
	const [searchParams, setSearchParams] = useSearchParams();
	const isDirectoryAvailable = useConfig(
		(state) => state.config?.msGraphLookup === true,
	);
	// a link straight to a resource opens before the list has read it
	const fetchedName = useAdminResourceName(
		entry.kind,
		resource ? "" : resourceId,
	);
	const name = resource?.name ?? fetchedName;
	const tabs = TABS.filter((tab) => tab.isAvailable?.(entry) ?? true);
	const requestedTab = searchParams.get("tab");
	const tab = tabs.some((option) => option.value === requestedTab)
		? (requestedTab as string)
		: "access";
	const target = { resourceType: entry.kind, id: resourceId } as const;
	const settingsType = entry.kind === "PROJECT" ? "PROJECT" : entry.type;
	const noun = GOVERNANCE_NOUNS[entry.kind].singular;
	const isModel = entry.type === "MODEL";
	const pagePath = getResourcePagePath(entry.kind, entry.type, resourceId);
	const dateCreated = formatLocalDateTime(
		resource?.dateCreated,
		"MMM D, YYYY",
	);

	const handleTabChange = (value: string) => {
		setSearchParams(
			(params) => {
				const next = new URLSearchParams(params);
				next.set("tab", value);
				return next;
			},
			{ replace: true },
		);
	};

	return (
		<section
			className={cn(
				surfaceVariants({ material: "card" }),
				"flex flex-1 flex-col overflow-hidden rounded-3xl",
			)}
		>
			<div className="border-edge flex flex-col gap-3 border-b px-4 py-3.5 sm:flex-row sm:items-center sm:justify-between">
				<div className="flex min-w-0 items-center gap-3">
					<GovernanceResourceIcon
						entry={entry}
						resource={resource ?? { id: resourceId, name }}
						className="size-13 rounded-xl text-sm"
					/>
					<div className="flex min-w-0 flex-col">
						<H3 className="truncate text-lg font-medium">{name}</H3>
						<ResourceId id={resourceId} name={name} />
						<Muted>
							{[
								entry.label,
								resource?.createdBy
									? `Created by ${resource.createdBy}`
									: null,
								dateCreated,
							]
								.filter(Boolean)
								.join(" · ")}
						</Muted>
					</div>
				</div>
				<div className="flex flex-wrap items-center gap-2">
					<PermissionsGuideButton
						// on a line of its own under the name, its icon starts where the logo does
						className="max-sm:-ms-2.5"
						hasUsageLimits={isModel}
						viewer={{ isAdminMode: true }}
					/>
					{pagePath ? (
						<Link
							to={pagePath}
							target="_blank"
							rel="noopener noreferrer"
							aria-label={`Open ${name} (opens in a new tab)`}
							className={buttonVariants({ variant: "outline" })}
						>
							<ExternalLink aria-hidden />
							Open
						</Link>
					) : null}
				</div>
			</div>

			<Tabs
				value={tab}
				onValueChange={handleTabChange}
				className="flex min-h-0 flex-1 flex-col gap-0"
			>
				<div className="border-edge overflow-x-auto border-b px-4 py-3">
					<TabsList size="sm">
						{tabs.map((option) => (
							<TabsTrigger
								key={option.value}
								value={option.value}
							>
								{option.label}
							</TabsTrigger>
						))}
					</TabsList>
				</div>
				<div className="flex-1 p-4">
					{/*
					 * Access stays mounted on every tab, so changes staged for
					 * this resource survive a look at another tab; moving to
					 * another resource asks first.
					 */}
					<TabsContent value="access" keepMounted>
						<BulkAccessManagement
							key={resourceId}
							target={target}
							name={name}
							noun={noun}
							admin
							isDirectoryAvailable={isDirectoryAvailable}
							isModel={isModel}
							headingLevel={3}
						/>
					</TabsContent>
					<TabsContent
						value="delegates"
						className="flex flex-col gap-6"
					>
						<GrantedAppsTable
							key={`apps-${resourceId}`}
							target={target}
							type={entry.type}
							admin
						/>
						{entry.kind === "ENGINE" ? (
							<EngineEnginesTable
								key={`engines-${resourceId}`}
								id={resourceId}
								type={entry.type}
								admin
							/>
						) : null}
						<ReceivedPermissionsTable
							key={`received-permissions-${resourceId}`}
							resourceType={entry.kind}
							id={resourceId}
							type={entry.type}
							name={name}
							admin
						/>
					</TabsContent>
					<TabsContent value="effective-permissions">
						<EffectivePermissions
							key={resourceId}
							target={target}
							name={name}
							admin
							isModel={isModel}
							headingLevel={3}
						/>
					</TabsContent>
					{isModel ? (
						<TabsContent value="usage-limits">
							<ModelUsageLimitsCard engineId={resourceId} admin />
						</TabsContent>
					) : null}
					<TabsContent value="requests">
						<PendingMembersTable
							type={settingsType}
							id={resourceId}
						/>
					</TabsContent>
					<TabsContent value="visibility">
						<SettingsTiles
							type={settingsType}
							name={noun}
							id={resourceId}
							direction="row"
							onDelete={onDeleted}
						/>
					</TabsContent>
					<TabsContent value="audit-trail">
						<ResourceAuditTrail
							scope={entry.kind}
							resourceId={resourceId}
						/>
					</TabsContent>
					<TabsContent value="smss">
						<UpdateSMSS type={settingsType} id={resourceId} />
					</TabsContent>
				</div>
			</Tabs>
		</section>
	);
};
