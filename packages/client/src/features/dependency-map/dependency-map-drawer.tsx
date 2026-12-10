import {
	AppWindow,
	ArrowDownToLine,
	ArrowUpFromLine,
	ExternalLink,
	Eye,
	Inbox,
	KeyRound,
	ScrollText,
	TriangleAlert,
	UserCheck,
	Users,
} from "lucide-react";
import { type ReactNode, useMemo } from "react";
import { Link } from "react-router";
import { PersonIdentity } from "@semoss/shared";
import {
	Accordion,
	AccordionContent,
	AccordionItem,
	AccordionTrigger,
} from "@semoss/ui/accordion";
import { Badge } from "@semoss/ui/badge";
import { Button, buttonVariants } from "@semoss/ui/button";
import { ButtonGroup } from "@semoss/ui/button-group";
import {
	Item,
	ItemActions,
	ItemContent,
	ItemMedia,
	ItemTitle,
} from "@semoss/ui/item";
import { Separator } from "@semoss/ui/separator";
import { InlineCode } from "@semoss/ui/typography";
import { formatDateTimeWithRelativeDay } from "@semoss/utility/date";
import type {
	DependencyDirection,
	UserCatalogReach,
} from "@/api/dependency-map";
import { ResourceId } from "@/components/shared/resource-id";
import { DependencyKindBadge } from "@/features/catalog/dependencies/dependency-kind-badge";
import { getGovernancePath } from "@/features/resource-governance/governance-type-view";
import { getResourcePagePath } from "@/utility/catalog";
import {
	DependencyDrawer,
	DRAWER_FACT_CLASS,
	DRAWER_FACT_LABEL_CLASS,
	DRAWER_FACT_VALUE_CLASS,
	DRAWER_FACTS_CLASS,
} from "./dependency-drawer";
import {
	type DependencyExploration,
	getTraversalCounts,
} from "./dependency-exploration";
import {
	ACCESS_LEVEL_LABELS,
	ACCESS_SOURCE_LABELS,
	type DependencyGraphIndex,
	describeLink,
	describeLinkForUser,
	getLinkAccess,
	traceGraph,
} from "./dependency-graph";
import { DependencyItemImage } from "./dependency-item-image";
import { DependencyLinkList } from "./dependency-link-list";
import { DrawerItemMeta } from "./drawer-item-meta";
import { DrawerLineage } from "./drawer-lineage";
import { focusCanvasItem } from "./focus-canvas-item";
import { MapTooltip } from "./map-tooltip";

/** The Resource Governance tabs the Security tab links to, in its order. */
const SECURITY_LINKS = [
	{
		tab: "access",
		label: "Access",
		icon: Users,
	},
	{
		tab: "effective-permissions",
		label: "Effective Permissions",
		icon: UserCheck,
	},
	{
		tab: "apps",
		label: "Apps",
		icon: AppWindow,
		isEngineOnly: true,
	},
	{
		tab: "requests",
		label: "Access Requests",
		icon: Inbox,
	},
	{
		tab: "audit-trail",
		label: "Audit Trail",
		icon: ScrollText,
	},
	{
		tab: "visibility",
		label: "Visibility",
		icon: Eye,
	},
] as const;

/** Props for {@link DependencyMapDrawer}. */
export interface DependencyMapDrawerProps {
	/** The whole network */
	index: DependencyGraphIndex;
	/** The selected item */
	selectedId: string;
	/** The selected link, which wins over the item */
	selectedEdgeId: string;
	/**
	 * What the picked user can use and how far their calls reach, or null when
	 * the User Access lens is off or it is being read
	 */
	reach: UserCatalogReach | null;
	/** The exploration shown, or null outside one */
	exploration: DependencyExploration | null;
	/** Clears the selection, closing the drawer */
	onClose: () => void;
	/**
	 * Traverses one level from an item: in the exploration when it shows the
	 * item, or in a new exploration from it otherwise
	 */
	onTraverse: (id: string, direction: DependencyDirection) => void;
	/** Centers the canvas on an item and selects it */
	onJump: (id: string) => void;
	/** Opens a link in the drawer */
	onSelectEdge: (id: string) => void;
}

/**
 * The side drawer for the selected item or link, beside the canvas inside the
 * map, so it stays when the map is expanded. It does not block the map:
 * clicking another item shows that one, and clicking the empty canvas, Close
 * or Escape closes it. Nothing is shown while nothing is selected.
 *
 * An item shows its overview (description, facts, and how far a change to it
 * reaches), what it uses and what uses it, and a Security tab linking to its
 * access, effective permissions, requests, audit trail and visibility in
 * Resource Governance. Its header traverses one level upstream or downstream
 * from it, naming how many items that shows. A link shows both ends, its
 * role, where it came from, and the access its dependency delegates to the
 * item that uses it. With a user picked, a link says how they get through it
 * and whose delegated access covers it, and an item lists the links out of it
 * they can't follow and those delegated access covers, as the backend walks
 * every path their calls take. The user who made an item, and the one who added
 * a link, is shown as people are everywhere (`PersonIdentity`), with the logo
 * of the login they used.
 */
export const DependencyMapDrawer = ({
	index,
	selectedId,
	selectedEdgeId,
	reach,
	exploration,
	onClose,
	onTraverse,
	onJump,
	onSelectEdge,
}: DependencyMapDrawerProps) => {
	const edge = index.edges.get(selectedEdgeId);
	const node = edge ? undefined : index.nodes.get(selectedId);
	const isOpen = !!edge || !!node;
	const openId = edge?.id ?? node?.id ?? "";

	/** Closes the drawer and puts focus back on the item or link it showed. */
	const handleClose = (): void => {
		onClose();
		requestAnimationFrame(() => focusCanvasItem(openId));
	};

	// how far a change reaches, both ways, all the way
	const changeReach = useMemo(() => {
		if (!node) {
			return null;
		}
		return {
			affected:
				traceGraph(index, node.id, "DEPENDENTS", null).nodeIds.size - 1,
			needs:
				traceGraph(index, node.id, "DEPENDENCIES", null).nodeIds.size -
				1,
		};
	}, [index, node]);

	let title = "";
	// a link's ends, under its title
	let description = "";
	// under an item's name: its type and how visible it is
	let headerMeta: ReactNode = null;
	// the item's actions, as icon buttons beside Close
	let headerActions: ReactNode = null;
	let body: ReactNode = null;

	if (edge) {
		const source = index.nodes.get(edge.source);
		const target = index.nodes.get(edge.target);
		const { role } = describeLink(edge);
		const added = edge.dateAdded
			? formatDateTimeWithRelativeDay(edge.dateAdded)
			: "";
		const sourceName = source?.name ?? edge.source;
		const targetName = target?.name ?? edge.target;
		const delegatedLevel =
			edge.delegatedPermission === null
				? null
				: ACCESS_LEVEL_LABELS[edge.delegatedPermission];
		title = "Link";
		description = `${sourceName} uses ${targetName}`;
		body = (
			<div className="flex flex-col gap-4 pt-4">
				<div className="flex flex-wrap gap-1">
					<DependencyKindBadge isAutomatic={edge.isAutomatic} />
					{edge.isAutomatic ? (
						<Badge variant="secondary">{role}</Badge>
					) : null}
					{edge.inCycle ? (
						<Badge variant="outline" className="gap-1">
							<TriangleAlert
								className="text-warning size-3"
								aria-hidden="true"
							/>
							Cycle
						</Badge>
					) : null}
					{delegatedLevel ? (
						<Badge variant="outline" className="gap-1">
							<KeyRound
								className="text-success size-3"
								aria-hidden="true"
							/>
							Delegated: {delegatedLevel}
						</Badge>
					) : null}
				</div>
				{edge.name ? (
					<InlineCode className="self-start font-medium break-all">
						{edge.name}
					</InlineCode>
				) : null}
				<p className="text-muted-foreground text-sm">
					{edge.description ||
						(edge.isAutomatic
							? "Recorded from the item's configuration. Change the configuration to change it."
							: "No description")}
				</p>
				{edge.addedBy || added ? (
					<dl className={DRAWER_FACTS_CLASS}>
						{edge.addedBy ? (
							<div className={DRAWER_FACT_CLASS}>
								<dt className={DRAWER_FACT_LABEL_CLASS}>
									Added By
								</dt>
								<dd className={DRAWER_FACT_VALUE_CLASS}>
									<PersonIdentity
										name={edge.addedBy}
										type={edge.addedByType ?? ""}
										id={edge.addedBy}
										isCompact={true}
									/>
								</dd>
							</div>
						) : null}
						{added ? (
							<div className={DRAWER_FACT_CLASS}>
								<dt className={DRAWER_FACT_LABEL_CLASS}>
									Added
								</dt>
								<dd>{added}</dd>
							</div>
						) : null}
					</dl>
				) : null}
				<p className="text-sm">
					{delegatedLevel
						? `${targetName} gives ${sourceName} ${delegatedLevel} access. People who use ${sourceName} reach it through that, without access of their own.`
						: `People who use ${sourceName} need access to ${targetName} too.`}
				</p>
				{/* how the picked user gets through this link, in red when a path
				of theirs reaches it with nothing to cover it */}
				{reach ? (
					<section
						aria-label="Picked User"
						className="border-primary flex flex-col gap-1 border-l-2 pl-3"
					>
						<p className="text-sm font-medium">Picked User</p>
						<p
							className={
								getLinkAccess(index, reach, edge) === "gap"
									? "text-destructive text-sm"
									: "text-sm"
							}
						>
							{describeLinkForUser(index, reach, edge)}
						</p>
					</section>
				) : null}
				<Separator />
				<section aria-label="From" className="flex flex-col gap-2">
					<p className="text-sm font-medium">From</p>
					<DependencyLinkList
						links={[edge]}
						end="source"
						index={index}
						onJump={onJump}
						onSelectEdge={onSelectEdge}
					/>
				</section>
				<section aria-label="To" className="flex flex-col gap-2">
					<p className="text-sm font-medium">To</p>
					<DependencyLinkList
						links={[edge]}
						end="target"
						index={index}
						onJump={onJump}
						onSelectEdge={onSelectEdge}
					/>
				</section>
			</div>
		);
	} else if (node) {
		const uses = index.outgoing.get(node.id) ?? [];
		const usedBy = index.incoming.get(node.id) ?? [];
		// undefined with no user picked, and null when the picked user cannot
		// use this item themselves
		const userAccess = reach
			? (reach.items.get(node.id) ?? null)
			: undefined;
		// the links out of this item a path of the picked user's reaches with
		// nothing to cover it, and the ones delegated access covers on every
		// path, as getLinkAccess reads each: links to deleted items are left out
		const gaps = reach
			? uses.filter((link) => getLinkAccess(index, reach, link) === "gap")
			: [];
		const delegated = reach
			? uses.filter(
					(link) => getLinkAccess(index, reach, link) === "delegated",
				)
			: [];
		// the links that bring the picked user here with no access of their own
		const delegatedFrom = reach
			? usedBy.filter(
					(link) => getLinkAccess(index, reach, link) === "delegated",
				)
			: [];
		const catalogPath = node.missing
			? null
			: getResourcePagePath(node.kind, node.type, node.id);
		const created = node.dateCreated
			? formatDateTimeWithRelativeDay(node.dateCreated)
			: "";
		title = node.name;
		const upstream = changeReach?.needs ?? 0;
		const downstream = changeReach?.affected ?? 0;
		headerMeta = (
			<DrawerItemMeta
				key={node.id}
				type={node.type}
				subtype={node.subtype}
			>
				{node.missing ? (
					<Badge variant="destructive">Deleted</Badge>
				) : null}
				{node.global ? <Badge variant="secondary">Public</Badge> : null}
				{node.discoverable ? (
					<Badge variant="secondary">Discoverable</Badge>
				) : null}
			</DrawerItemMeta>
		);
		const toShow = getTraversalCounts(index, exploration, node.id);
		let traverseUpstreamLabel = "Everything it uses is shown";
		if (toShow.upstream > 0) {
			traverseUpstreamLabel = `Traverse Upstream (${toShow.upstream.toLocaleString()})`;
		} else if (upstream === 0) {
			traverseUpstreamLabel = "Uses nothing";
		}
		let traverseDownstreamLabel = "Everything that uses it is shown";
		if (toShow.downstream > 0) {
			traverseDownstreamLabel = `Traverse Downstream (${toShow.downstream.toLocaleString()})`;
		} else if (downstream === 0) {
			traverseDownstreamLabel = "Nothing uses it";
		}
		headerActions = (
			<ButtonGroup aria-label="Item actions">
				{catalogPath ? (
					<MapTooltip label="Open in Catalog">
						<Link
							to={catalogPath}
							target="_blank"
							rel="noopener noreferrer"
							aria-label="Open in Catalog (opens in a new tab)"
							className={buttonVariants({
								size: "icon-sm",
								variant: "ghost",
							})}
						>
							<ExternalLink aria-hidden="true" />
						</Link>
					</MapTooltip>
				) : null}
				{/* aria-disabled rather than disabled, so an empty way keeps focus
				    and its tooltip says why */}
				<MapTooltip label={traverseUpstreamLabel}>
					<Button
						type="button"
						size="icon-sm"
						variant="ghost"
						aria-label={traverseUpstreamLabel}
						aria-disabled={toShow.upstream === 0}
						className="aria-disabled:cursor-not-allowed aria-disabled:opacity-50"
						onClick={() => {
							if (toShow.upstream > 0) {
								onTraverse(node.id, "DEPENDENCIES");
							}
						}}
					>
						<ArrowUpFromLine aria-hidden="true" />
					</Button>
				</MapTooltip>
				<MapTooltip label={traverseDownstreamLabel}>
					<Button
						type="button"
						size="icon-sm"
						variant="ghost"
						aria-label={traverseDownstreamLabel}
						aria-disabled={toShow.downstream === 0}
						className="aria-disabled:cursor-not-allowed aria-disabled:opacity-50"
						onClick={() => {
							if (toShow.downstream > 0) {
								onTraverse(node.id, "DEPENDENTS");
							}
						}}
					>
						<ArrowDownToLine aria-hidden="true" />
					</Button>
				</MapTooltip>
			</ButtonGroup>
		);
		body = (
			// a new key per item, so each opens on its overview
			<Accordion key={node.id} multiple defaultValue={["overview"]}>
				<AccordionItem value="overview">
					<AccordionTrigger>Overview</AccordionTrigger>
					<AccordionContent className="flex flex-col gap-4">
						<ResourceId id={node.id} name={node.name} />
						{node.missing ? (
							<p className="text-sm">
								This item was deleted, but {usedBy.length}{" "}
								{usedBy.length === 1
									? "item still lists"
									: "items still list"}{" "}
								it as a dependency. Open them from Lineage to
								remove the link.
							</p>
						) : (
							<p className="text-muted-foreground text-sm">
								{node.description || "No description"}
							</p>
						)}
						{userAccess !== undefined ? (
							<section
								aria-label="Picked User"
								className="border-primary flex flex-col gap-1 border-l-2 pl-3"
							>
								<p className="text-sm font-medium">
									Picked User
								</p>
								<p className="text-sm">
									{userAccess
										? `${ACCESS_LEVEL_LABELS[userAccess.permission]}, ${ACCESS_SOURCE_LABELS[userAccess.source]}`
										: reach?.reachedIds.has(node.id)
											? "No access of their own. Reaches it through delegated access."
											: "Has no access"}
								</p>
								{gaps.length > 0 ? (
									<p className="text-destructive text-sm">
										Can't use {gaps.length} of the items
										this uses, so it may fail for them.
									</p>
								) : null}
							</section>
						) : null}
						{node.createdBy || created ? (
							<dl className={DRAWER_FACTS_CLASS}>
								{node.createdBy ? (
									<div className={DRAWER_FACT_CLASS}>
										<dt className={DRAWER_FACT_LABEL_CLASS}>
											Created By
										</dt>
										<dd className={DRAWER_FACT_VALUE_CLASS}>
											<PersonIdentity
												name={node.createdBy}
												type={node.createdByType ?? ""}
												id={node.createdBy}
												isCompact={true}
											/>
										</dd>
									</div>
								) : null}
								{created ? (
									<div className={DRAWER_FACT_CLASS}>
										<dt className={DRAWER_FACT_LABEL_CLASS}>
											Created
										</dt>
										<dd>{created}</dd>
									</div>
								) : null}
							</dl>
						) : null}
						{gaps.length > 0 ? (
							<section
								aria-label="Uses But the User Can't"
								className="flex flex-col gap-2"
							>
								<p className="text-sm font-medium">
									Uses But the User Can't ({gaps.length})
								</p>
								<DependencyLinkList
									links={gaps}
									end="target"
									index={index}
									onJump={onJump}
									onSelectEdge={onSelectEdge}
								/>
							</section>
						) : null}
						{delegated.length > 0 ? (
							<section
								aria-label="Uses Through Delegated Access"
								className="flex flex-col gap-2"
							>
								<p className="text-sm font-medium">
									Uses Through Delegated Access (
									{delegated.length})
								</p>
								<DependencyLinkList
									links={delegated}
									end="target"
									index={index}
									onJump={onJump}
									onSelectEdge={onSelectEdge}
								/>
							</section>
						) : null}
						{delegatedFrom.length > 0 ? (
							<section
								aria-label="Reached Through"
								className="flex flex-col gap-2"
							>
								<p className="text-sm font-medium">
									Reached Through ({delegatedFrom.length})
								</p>
								<DependencyLinkList
									links={delegatedFrom}
									end="source"
									index={index}
									onJump={onJump}
									onSelectEdge={onSelectEdge}
								/>
							</section>
						) : null}
					</AccordionContent>
				</AccordionItem>
				<DrawerLineage
					upstreamCount={upstream}
					downstreamCount={downstream}
					upstreamNote={`${upstream} in all, ${uses.length} directly`}
					downstreamNote={`${downstream} in all, ${usedBy.length} directly`}
					upstream={
						<DependencyLinkList
							links={uses}
							end="target"
							index={index}
							onJump={onJump}
							onSelectEdge={onSelectEdge}
						/>
					}
					downstream={
						<DependencyLinkList
							links={usedBy}
							end="source"
							index={index}
							onJump={onJump}
							onSelectEdge={onSelectEdge}
						/>
					}
				/>
				{node.missing ? null : (
					<AccordionItem value="security">
						<AccordionTrigger>Security</AccordionTrigger>
						<AccordionContent>
							<ul
								aria-label="Open in Resource Governance"
								className="flex flex-col"
							>
								{SECURITY_LINKS.filter(
									(link) =>
										!("isEngineOnly" in link) ||
										node.kind === "ENGINE",
								).map(({ tab, label, icon: Icon }) => (
									<li key={tab}>
										<Item
											size="sm"
											className="px-2"
											render={
												<Link
													to={`${getGovernancePath(node.type, node.id)}?tab=${tab}`}
													target="_blank"
													rel="noopener noreferrer"
												/>
											}
										>
											<ItemMedia variant="icon">
												<Icon aria-hidden="true" />
											</ItemMedia>
											<ItemContent>
												<ItemTitle>
													{`${label} `}
													<span className="sr-only">
														(opens in a new tab)
													</span>
												</ItemTitle>
											</ItemContent>
											<ItemActions>
												<ExternalLink
													className="text-muted-foreground size-3.5"
													aria-hidden="true"
												/>
											</ItemActions>
										</Item>
									</li>
								))}
							</ul>
						</AccordionContent>
					</AccordionItem>
				)}
			</Accordion>
		);
	}

	if (!isOpen) {
		return null;
	}
	return (
		<DependencyDrawer
			label={edge ? description : title}
			title={title}
			description={edge ? description : undefined}
			media={
				node ? (
					<DependencyItemImage node={node} className="size-10" />
				) : null
			}
			actions={headerActions}
			meta={headerMeta}
			focusKey={openId}
			onClose={handleClose}
		>
			{body}
		</DependencyDrawer>
	);
};
