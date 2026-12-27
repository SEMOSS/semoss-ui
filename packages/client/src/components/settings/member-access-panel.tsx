import { ChevronDown, Copy, Lock } from "lucide-react";
import { useCallback, useEffect, useRef, useState } from "react";
import { useIteratorApi } from "@semoss/sdk/react";
import { AppCatalogAvatar } from "@semoss/shared";
import { Avatar, AvatarFallback } from "@semoss/ui/avatar";
import { Badge } from "@semoss/ui/badge";
import { Button } from "@semoss/ui/button";
import {
	Command,
	CommandEmpty,
	CommandGroup,
	CommandInput,
	CommandItem,
	CommandList,
} from "@semoss/ui/command";
import { useDebouncedValue } from "@semoss/ui/hooks/use-debounced-value";
import { useInfiniteScroll } from "@semoss/ui/hooks/use-infinite-scroll";
import { Label } from "@semoss/ui/label";
import { Popover, PopoverContent, PopoverTrigger } from "@semoss/ui/popover";
import { Spinner } from "@semoss/ui/spinner";
import { Tabs, TabsList, TabsTrigger } from "@semoss/ui/tabs";
import { toast } from "@semoss/ui/toast";
import { cn } from "@semoss/ui/utils";
import { getProjects, setUserLocked } from "@/api";
import { useSettings } from "@/hooks";
import { MemberProfileForm } from "./member-profile-form";
import { MemberResourceAccess } from "./member-resource-access";
import type { SETTINGS_MEMBER } from "./settings.types";

type VIEW = "PROFILE" | "PROJECT" | "ENGINE" | "INSIGHT";

/** Page size for the Insights app combobox. */
const APP_PAGE_SIZE = 25;

interface MemberAccessPanelProps {
	/** The selected user whose access is being managed */
	user: SETTINGS_MEMBER;
	/** Called after the user's profile/roles change so the list can refresh */
	onUserChanged: () => void;
}

/**
 * Right pane of the members tab: the selected user's profile/roles and their
 * access to apps, engines, and a project's insights.
 */
export const MemberAccessPanel = ({
	user,
	onUserChanged,
}: MemberAccessPanelProps) => {
	const { adminMode } = useSettings();

	const [view, setView] = useState<VIEW>("PROFILE");
	const [member, setMember] = useState<SETTINGS_MEMBER>(user);
	const [insightProjectId, setInsightProjectId] = useState<string>("");
	const [unlocking, setUnlocking] = useState(false);

	// Insights app picker (combobox): the project catalog is large, so it is
	// searched + paged server-side via infinite scroll instead of a plain
	// Select that would load every project at once.
	const [appOpen, setAppOpen] = useState(false);
	const [appSearch, setAppSearch] = useState("");
	const debouncedAppSearch = useDebouncedValue(appSearch);
	const [selectedApp, setSelectedApp] = useState<{
		id: string;
		name: string;
	} | null>(null);

	// Keep the local copy in sync and reset transient state when the selection changes
	useEffect(() => {
		setMember(user);
		setInsightProjectId("");
		setSelectedApp(null);
		setAppOpen(false);
		setAppSearch("");
		setView("PROFILE");
	}, [user]);

	const appsIterator = useIteratorApi(
		(limit, offset) =>
			getProjects(
				adminMode,
				debouncedAppSearch || undefined,
				offset,
				limit,
			),
		{ enabled: appOpen, limit: APP_PAGE_SIZE },
		[adminMode, debouncedAppSearch],
	);

	// Stable onNext so useInfiniteScroll keeps its listener across load-state changes.
	const appNextRef = useRef(appsIterator.next);
	useEffect(() => {
		appNextRef.current = appsIterator.next;
	}, [appsIterator.next]);
	const handleAppNext = useCallback(() => appNextRef.current(), []);

	const { setScroll: setAppScroll } = useInfiniteScroll({
		disabled: !appOpen || appsIterator.isLoading || !appsIterator.hasMore,
		onNext: handleAppNext,
	});

	const openAppPicker = () => {
		appsIterator.reset();
		setAppOpen(true);
	};
	const closeAppPicker = () => {
		setAppOpen(false);
		setAppSearch("");
	};

	const displayName = member.name || member.id || "Unknown";

	const handleCopy = (value: string) => {
		navigator.clipboard.writeText(value);
		toast.add({ type: "success", title: "Copied to clipboard" });
	};

	// A muted "label: value" line with a ghost copy button (mirrors user-popover).
	const copyableField = (label: string, value: string) => (
		<div className="text-muted-foreground flex min-w-0 items-center gap-1 text-sm">
			<span className="shrink-0">{label}:</span>
			<span className="truncate">{value}</span>
			<Button
				variant="ghost"
				size="icon-sm"
				className="size-5 shrink-0"
				aria-label={`Copy ${label}`}
				onClick={() => handleCopy(value)}
			>
				<Copy className="size-3" />
			</Button>
		</div>
	);

	const handleUnlock = async () => {
		setUnlocking(true);
		try {
			const response = await setUserLocked(
				adminMode,
				member.id,
				member.type,
				false,
			);
			if (response?.data?.success) {
				toast.add({ type: "success", title: "User unlocked" });
				setMember({ ...member, locked: false });
				onUserChanged();
			} else {
				toast.add({ type: "error", title: "Failed to unlock user" });
			}
		} catch (error) {
			toast.add({ type: "error", title: String(error) });
		} finally {
			setUnlocking(false);
		}
	};

	return (
		<div className="flex h-full flex-col gap-3">
			{/* Header */}
			<div className="flex min-w-0 items-center gap-3">
				<Avatar className="size-9 shrink-0">
					<AvatarFallback>
						{displayName.charAt(0).toUpperCase()}
					</AvatarFallback>
				</Avatar>
				<div className="flex min-w-0 flex-col leading-tight">
					<span className="truncate text-base font-semibold">
						{displayName}
					</span>
					{copyableField("id", member.id)}
					{member.email ? copyableField("email", member.email) : null}
				</div>
			</div>

			{member.locked ? (
				<div className="border-warning/40 bg-warning/10 flex flex-wrap items-center justify-between gap-3 rounded-md border p-3">
					<div className="flex items-center gap-2">
						<Lock className="text-warning size-4 shrink-0" />
						<div className="flex flex-col">
							<span className="text-sm font-medium">
								This user is locked
							</span>
							<span className="text-muted-foreground text-xs">
								They can't sign in until unlocked. Unlock the
								user to restore their access.
							</span>
						</div>
					</div>
					<Button
						size="sm"
						variant="outline"
						disabled={unlocking}
						onClick={handleUnlock}
					>
						{unlocking ? "Unlocking..." : "Unlock User"}
					</Button>
				</div>
			) : null}

			<Tabs
				value={view}
				onValueChange={(value) => setView(value as VIEW)}
			>
				<TabsList className="w-fit max-w-full flex-wrap">
					<TabsTrigger value="PROFILE">Profile</TabsTrigger>
					<TabsTrigger value="PROJECT">Projects</TabsTrigger>
					<TabsTrigger value="ENGINE">Engines</TabsTrigger>
					<TabsTrigger value="INSIGHT">Insights</TabsTrigger>
				</TabsList>
			</Tabs>

			<div className="flex min-h-0 flex-1 flex-col">
				{view === "PROFILE" ? (
					<div className="min-h-0 flex-1 overflow-y-auto">
						<MemberProfileForm
							user={member}
							onSaved={(updated) => {
								setMember(updated);
								onUserChanged();
							}}
						/>
					</div>
				) : null}

				{view === "PROJECT" ? (
					<MemberResourceAccess
						kind="PROJECT"
						userId={member.id}
						userType={member.type}
					/>
				) : null}

				{view === "ENGINE" ? (
					<MemberResourceAccess
						kind="ENGINE"
						userId={member.id}
						userType={member.type}
					/>
				) : null}

				{view === "INSIGHT" ? (
					<div className="flex min-h-0 flex-1 flex-col gap-3">
						<div className="flex shrink-0 flex-col gap-1.5">
							<Label className="text-muted-foreground text-sm">
								Project
							</Label>
							<Popover
								open={appOpen}
								onOpenChange={(isOpen) =>
									isOpen ? openAppPicker() : closeAppPicker()
								}
							>
								<PopoverTrigger
									render={
										<Button
											variant="outline"
											role="combobox"
											aria-expanded={appOpen}
											className="h-auto w-full max-w-sm justify-start py-2 text-left"
										/>
									}
								>
									{selectedApp ? (
										<div className="flex w-full min-w-0 items-center gap-2">
											<AppCatalogAvatar
												projectId={selectedApp.id}
												name={selectedApp.name}
												className="size-8 shrink-0 rounded-md text-xs"
											/>
											<div className="flex min-w-0 flex-col text-left">
												<span className="truncate font-medium">
													{selectedApp.name}
												</span>
												<span className="text-muted-foreground truncate text-xs">
													id: {selectedApp.id}
												</span>
											</div>
											<ChevronDown className="ms-auto size-4 shrink-0 opacity-70" />
										</div>
									) : (
										<span className="text-muted-foreground flex w-full items-center">
											Select a project to manage its
											insights
											<ChevronDown className="ms-auto size-4 shrink-0 opacity-70" />
										</span>
									)}
								</PopoverTrigger>
								<PopoverContent
									align="start"
									className="w-(--anchor-width) min-w-72 p-0"
								>
									<Command shouldFilter={false}>
										<CommandInput
											placeholder="Search projects"
											value={appSearch}
											onValueChange={setAppSearch}
										/>
										<CommandList ref={setAppScroll}>
											<CommandEmpty>
												{appsIterator.isLoading &&
												appsIterator.data.length ===
													0 ? (
													<div className="flex items-center justify-center py-4">
														<Spinner />
													</div>
												) : (
													"No projects found"
												)}
											</CommandEmpty>
											<CommandGroup>
												{appsIterator.data.map(
													(project) => {
														const name =
															project.project_display_name ||
															project.project_name ||
															project.project_id;
														const isSelected =
															insightProjectId ===
															project.project_id;
														return (
															<CommandItem
																key={
																	project.project_id
																}
																value={
																	project.project_id
																}
																onSelect={() => {
																	setInsightProjectId(
																		project.project_id,
																	);
																	setSelectedApp(
																		{
																			id: project.project_id,
																			name,
																		},
																	);
																	closeAppPicker();
																}}
																className={cn(
																	isSelected &&
																		"bg-primary/10 data-[selected=true]:bg-primary/15",
																)}
															>
																<AppCatalogAvatar
																	projectId={
																		project.project_id
																	}
																	name={name}
																	className="me-2 size-8 shrink-0 rounded-md text-xs"
																/>
																<div className="flex min-w-0 flex-1 flex-col">
																	<span className="truncate font-medium">
																		{name}
																	</span>
																	<span className="text-muted-foreground truncate text-xs">
																		id:{" "}
																		{
																			project.project_id
																		}
																	</span>
																</div>
																{project.project_type ? (
																	<Badge
																		variant="secondary"
																		className="ms-2 shrink-0 rounded-full"
																	>
																		{
																			project.project_type
																		}
																	</Badge>
																) : null}
															</CommandItem>
														);
													},
												)}
												{appsIterator.isLoading &&
													appsIterator.data.length >
														0 && (
														<div className="flex items-center justify-center py-2">
															<Spinner className="size-4" />
														</div>
													)}
											</CommandGroup>
										</CommandList>
									</Command>
								</PopoverContent>
							</Popover>
						</div>
						{insightProjectId ? (
							<MemberResourceAccess
								kind="INSIGHT"
								userId={member.id}
								userType={member.type}
								projectId={insightProjectId}
							/>
						) : (
							<div className="text-muted-foreground flex h-24 items-center justify-center text-sm">
								Select a project to view and edit its insight
								access
							</div>
						)}
					</div>
				) : null}
			</div>
		</div>
	);
};
