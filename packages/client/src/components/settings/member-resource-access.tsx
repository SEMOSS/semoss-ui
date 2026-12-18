import { Plus } from "lucide-react";
import { useCallback, useEffect, useRef, useState } from "react";
import type { Role } from "@semoss/sdk";
import { useIteratorApi } from "@semoss/sdk/react";
import { AppCatalogAvatar, EngineSubtypeIcon } from "@semoss/shared";
import { Button } from "@semoss/ui/button";
import { useDebouncedValue } from "@semoss/ui/hooks/use-debounced-value";
import { useInfiniteScroll } from "@semoss/ui/hooks/use-infinite-scroll";
import {
	Select,
	SelectContent,
	SelectItem,
	SelectTrigger,
	SelectValue,
} from "@semoss/ui/select";
import { toast } from "@semoss/ui/toast";
import {
	type AccessKind,
	editUserAccess,
	getAllUserEngines,
	getAllUserProjects,
	getUserEnginesNoCredentials,
	getUserProjectsNoCredentials,
	grantUserAccess,
	revokeUserAccess,
	type UserAccessPageOptions,
	type UserInsightAccess,
	type UserResourceAccess,
} from "@/api";
import { CatalogTypeIcon } from "@/components/shared/catalog-type-icon";
import { useAPI, useSettings } from "@/hooks";
import {
	ALL_ENGINE_TYPES,
	ALL_PROJECT_TYPES,
	getEngineLabel,
	getProjectLabel,
} from "@/utility/catalog";
import type { GrantCandidate } from "./user-access-grant-overlay";
import { UserAccessGrantOverlay } from "./user-access-grant-overlay";
import { UserAccessTable } from "./user-access-table";

/** Page size for the infinite-scroll lists. */
const PAGE_SIZE = 25;

/** Wire permission values that count as "has access". */
const HAS_ACCESS = new Set<string>(["OWNER", "EDIT", "READ_ONLY"]);

interface MemberResourceAccessProps {
	/** The user id of the login whose access is being managed */
	userId: string;
	/** The login type of that login, such as NATIVE */
	userType: string;
	/** Which kind of resource this section manages */
	kind: AccessKind;
	/** Selected project; required (and only used) when kind is INSIGHT */
	projectId?: string;
}

/**
 * A self-contained section that lists and edits the access of one login of a
 * user (id and login type) to one kind of resource (projects, engines, or a
 * project's insights).
 *
 * Projects and engines are paginated + infinite-scrolled (server-side search and
 * type filter) via useIteratorApi; the catalogs are large enough that
 * unbounded fetches were crashing the backend. Insights are project-scoped and
 * bounded, so they stay on the simpler useAPI path.
 */
export const MemberResourceAccess = ({
	userId,
	userType,
	kind,
	projectId,
}: MemberResourceAccessProps) => {
	const { adminMode } = useSettings();

	const isInsight = kind === "INSIGHT";
	const isEngine = kind === "ENGINE";
	// every type, insights and notebooks included, named as the catalogs name them
	const typeOptions: readonly { value: string; label: string }[] = isEngine
		? ALL_ENGINE_TYPES.map((type) => ({
				value: type,
				label: getEngineLabel(type),
			}))
		: ALL_PROJECT_TYPES.map((type) => ({
				value: type,
				label: getProjectLabel(type),
			}));

	const [busy, setBusy] = useState(false);
	const [grantOpen, setGrantOpen] = useState(false);
	const [grantSearch, setGrantSearch] = useState("");
	const debouncedGrantSearch = useDebouncedValue(grantSearch);
	// Server-side type filters: one for the current-access table, one for the
	// grant catalog. "ALL" means no filter.
	const [tableType, setTableType] = useState<string>("ALL");
	const [grantType, setGrantType] = useState<string>("ALL");

	// Insights are bounded and project-scoped, so they stay on useAPI. Only the
	// active INSIGHT section fires a request (an empty tuple stays idle).
	const insightsApi = useAPI(
		(isInsight && projectId
			? [
					"getAllProjectInsightUsers",
					adminMode,
					projectId,
					userId,
					userType,
				]
			: []) as unknown as [
			"getAllProjectInsightUsers",
			boolean,
			string,
			string,
			string,
		],
	);

	// Current access (projects/engines): paginated, type-filtered, infinite scroll.
	const tableIterator = useIteratorApi<UserResourceAccess>(
		(limit, offset) => {
			const options: UserAccessPageOptions = {
				types: tableType === "ALL" ? undefined : [tableType],
				limit,
				offset,
			};
			return isEngine
				? getAllUserEngines(adminMode, userId, userType, options)
				: getAllUserProjects(adminMode, userId, userType, options);
		},
		{ enabled: !isInsight, limit: PAGE_SIZE },
		[kind, adminMode, userId, userType, tableType],
	);

	// Grant catalog (projects/engines the user lacks): paginated, searchable.
	const grantIterator = useIteratorApi<GrantCandidate>(
		(limit, offset) => {
			const options: UserAccessPageOptions = {
				types: grantType === "ALL" ? undefined : [grantType],
				searchTerm: debouncedGrantSearch || undefined,
				limit,
				offset,
			};
			return isEngine
				? getUserEnginesNoCredentials(
						adminMode,
						userId,
						userType,
						options,
					)
				: getUserProjectsNoCredentials(
						adminMode,
						userId,
						userType,
						options,
					);
		},
		{ enabled: grantOpen && !isInsight, limit: PAGE_SIZE },
		[kind, adminMode, userId, userType, grantType, debouncedGrantSearch],
	);

	// Stable onNext refs so useInfiniteScroll doesn't tear down its listener each
	// time the iterator's `next` identity changes (mirrors engine-select.tsx).
	const tableNextRef = useRef(tableIterator.next);
	useEffect(() => {
		tableNextRef.current = tableIterator.next;
	}, [tableIterator.next]);
	const handleTableNext = useCallback(() => tableNextRef.current(), []);

	const grantNextRef = useRef(grantIterator.next);
	useEffect(() => {
		grantNextRef.current = grantIterator.next;
	}, [grantIterator.next]);
	const handleGrantNext = useCallback(() => grantNextRef.current(), []);

	const { setScroll: setTableScroll } = useInfiniteScroll({
		disabled:
			isInsight || tableIterator.isLoading || !tableIterator.hasMore,
		onNext: handleTableNext,
	});
	const { setScroll: setGrantScroll } = useInfiniteScroll({
		disabled:
			isInsight ||
			!grantOpen ||
			grantIterator.isLoading ||
			!grantIterator.hasMore,
		onNext: handleGrantNext,
	});

	// Rows / candidates: insights come from useAPI, projects/engines from iterators.
	const insights = (insightsApi.data as UserInsightAccess[]) ?? [];
	const insightsLoading =
		insightsApi.status === "INITIAL" || insightsApi.status === "LOADING";

	const tableRows: UserResourceAccess[] = isInsight
		? insights.filter((row) => HAS_ACCESS.has(row.permission))
		: tableIterator.data;
	const tableLoading = isInsight
		? insightsLoading
		: tableIterator.isLoading && tableIterator.data.length === 0;
	const tableLoadingMore =
		!isInsight && tableIterator.isLoading && tableIterator.data.length > 0;

	const grantCandidates: GrantCandidate[] = (() => {
		if (!isInsight) {
			return grantIterator.data;
		}
		const list = insights
			.filter((row) => !HAS_ACCESS.has(row.permission))
			.map((row) => ({ id: row.id, name: row.name }));
		const search = grantSearch.trim().toLowerCase();
		return search === ""
			? list
			: list.filter(
					(item) =>
						item.name.toLowerCase().includes(search) ||
						item.id.toLowerCase().includes(search),
				);
	})();
	const grantLoading = isInsight
		? insightsLoading
		: grantIterator.isLoading && grantIterator.data.length === 0;
	const grantLoadingMore =
		!isInsight && grantIterator.isLoading && grantIterator.data.length > 0;

	const refresh = () => {
		if (isInsight) {
			insightsApi.refresh();
		} else {
			tableIterator.reset();
		}
	};

	const openGrant = () => {
		// Start each grant session from a clean first page.
		grantIterator.reset();
		setGrantOpen(true);
	};

	const closeGrant = () => {
		setGrantOpen(false);
		setGrantSearch("");
	};

	const runMutation = async (
		action: () => Promise<boolean>,
		successMessage: string,
		// Applied on success instead of a full refetch, so edits/removals keep the
		// current scroll position and accumulated pages. Falls back to refresh().
		onLocalSuccess?: () => void,
	) => {
		setBusy(true);
		try {
			const ok = await action();
			if (ok) {
				toast.add({ type: "success", title: successMessage });
				if (onLocalSuccess) {
					onLocalSuccess();
				} else {
					refresh();
				}
			} else {
				toast.add({
					type: "error",
					title: "The request did not succeed",
				});
			}
		} catch (error) {
			toast.add({ type: "error", title: String(error) });
		} finally {
			setBusy(false);
		}
	};

	// Patch a single loaded row in place after a confirmed mutation: no refetch,
	// so the list does not jump back to the top. Insights live in useAPI; projects
	// and engines live in the paginated iterator.
	const patchRow = (
		id: string,
		change: (row: UserResourceAccess) => UserResourceAccess | null,
	) => {
		if (isInsight) {
			insightsApi.update(
				insights.flatMap((row) => {
					if (row.id !== id) {
						return [row];
					}
					const next = change(row);
					return next ? [next as UserInsightAccess] : [];
				}),
			);
		} else {
			tableIterator.update((rows) =>
				rows.flatMap((row) => {
					if (row.id !== id) {
						return [row];
					}
					const next = change(row);
					return next ? [next] : [];
				}),
			);
		}
	};

	const handleEdit = (row: UserResourceAccess, permission: Role) => {
		runMutation(
			() =>
				editUserAccess(
					kind,
					adminMode,
					{ resourceId: row.id, userId, userType, projectId },
					permission,
				),
			"Permission updated",
			() => patchRow(row.id, (current) => ({ ...current, permission })),
		);
	};

	const handleRemove = (row: UserResourceAccess) => {
		runMutation(
			() =>
				revokeUserAccess(kind, adminMode, {
					resourceId: row.id,
					userId,
					userType,
					projectId,
				}),
			"Access removed",
			() => patchRow(row.id, () => null),
		);
	};

	const handleGrant = async (
		selected: GrantCandidate[],
		permission: Role,
	) => {
		setBusy(true);
		try {
			const results = await Promise.all(
				selected.map((candidate) =>
					grantUserAccess(
						kind,
						adminMode,
						{
							resourceId: candidate.id,
							userId,
							userType,
							projectId,
						},
						permission,
					).catch(() => false),
				),
			);
			const granted = results.filter(Boolean).length;
			if (granted > 0) {
				toast.add({
					type: "success",
					title: `Granted access to ${granted} ${
						granted === 1 ? "resource" : "resources"
					}`,
				});
			}
			if (granted < selected.length) {
				toast.add({
					type: "error",
					title: `Failed to grant ${selected.length - granted} of ${selected.length}`,
				});
			}
			closeGrant();
			refresh();
		} finally {
			setBusy(false);
		}
	};

	const grantTitle = isInsight
		? "Grant Insight Access"
		: isEngine
			? "Grant Engine Access"
			: "Grant Project Access";

	const renderResourceIcon = (resource: {
		id?: string;
		name: string;
		type?: string;
		subtype?: string;
	}) =>
		isEngine ? (
			<EngineSubtypeIcon
				engineType={resource.type || "DATABASE"}
				engineSubtype={resource.subtype}
				className="size-8 rounded object-contain"
			/>
		) : (
			<AppCatalogAvatar
				mode={isInsight ? "initials" : "image"}
				projectId={isInsight ? undefined : resource.id}
				name={resource.name || resource.id || ""}
				className="size-8 rounded-md text-xs"
			/>
		);

	const typeSelect = (
		value: string,
		onChange: (value: string) => void,
		triggerClassName: string,
	) => (
		<Select
			items={[
				{
					value: "ALL",
					label: (
						<span className="flex items-center gap-2">
							<CatalogTypeIcon type="ALL" />
							All Types
						</span>
					),
				},
				...typeOptions.map((option) => ({
					value: option.value,
					label: (
						<span className="flex items-center gap-2">
							<CatalogTypeIcon type={option.value} />
							{option.label}
						</span>
					),
				})),
			]}
			value={value}
			onValueChange={onChange}
		>
			<SelectTrigger className={triggerClassName}>
				<SelectValue />
			</SelectTrigger>
			<SelectContent>
				<SelectItem value="ALL">
					<span className="flex items-center gap-2">
						<CatalogTypeIcon type="ALL" />
						All Types
					</span>
				</SelectItem>
				{typeOptions.map((option) => (
					<SelectItem key={option.value} value={option.value}>
						<span className="flex items-center gap-2">
							<CatalogTypeIcon type={option.value} />
							{option.label}
						</span>
					</SelectItem>
				))}
			</SelectContent>
		</Select>
	);

	return (
		<div className="flex min-h-0 flex-1 flex-col gap-3">
			<div className="flex flex-wrap items-center justify-between gap-2">
				<div className="flex items-center gap-2">
					{isInsight
						? null
						: typeSelect(tableType, setTableType, "h-8 w-[160px]")}
				</div>
				<Button size="sm" disabled={busy} onClick={openGrant}>
					<Plus className="size-4" />
					Grant access
				</Button>
			</div>

			<UserAccessTable
				rows={tableRows}
				showType={!isInsight}
				loading={tableLoading}
				loadingMore={tableLoadingMore}
				busy={busy}
				scrollRef={isInsight ? undefined : setTableScroll}
				renderIcon={renderResourceIcon}
				onEdit={handleEdit}
				onRemove={handleRemove}
				emptyMessage={
					isInsight
						? "This user has no insight access in the selected project"
						: "This user has no access yet"
				}
			/>

			<UserAccessGrantOverlay
				open={grantOpen}
				title={grantTitle}
				candidates={grantCandidates}
				loading={grantLoading}
				loadingMore={grantLoadingMore}
				busy={busy}
				renderIcon={renderResourceIcon}
				search={grantSearch}
				onSearchChange={setGrantSearch}
				scrollRef={isInsight ? undefined : setGrantScroll}
				headerControls={
					isInsight
						? null
						: typeSelect(grantType, setGrantType, "h-9 w-[160px]")
				}
				onClose={closeGrant}
				onGrant={handleGrant}
			/>
		</div>
	);
};
