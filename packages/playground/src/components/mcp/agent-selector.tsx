import {
	Bot,
	PlusIcon,
	SearchIcon,
	SquareArrowOutUpRightIcon,
} from "lucide-react";
import { useId, useState } from "react";
import { useTranslation } from "@semoss/i18n";
import { useSessionIteratorPixel } from "@semoss/sdk/react";
import { AppCatalogAvatar } from "@semoss/shared";
import { Alert, AlertDescription } from "@semoss/ui/alert";
import { Badge } from "@semoss/ui/badge";
import { Button } from "@semoss/ui/button";
import { useDebouncedValue } from "@semoss/ui/hooks/use-debounced-value";
import { useInfiniteScroll } from "@semoss/ui/hooks/use-infinite-scroll";
import {
	InputGroup,
	InputGroupAddon,
	InputGroupInput,
} from "@semoss/ui/input-group";
import { Label } from "@semoss/ui/label";
import { RadioGroup, RadioGroupItem } from "@semoss/ui/radio-group";
import { Spinner } from "@semoss/ui/spinner";
import { Muted } from "@semoss/ui/typography";
import { cn } from "@semoss/ui/utils";
import type { App, Workspace } from "@/types";

type WorkspaceRef = Pick<Workspace, "workspace_id"> &
	Partial<Pick<Workspace, "name" | "external_agent">>;

/** Radio value of the Default Agent choice; agent ids are never this. */
const DEFAULT_AGENT_VALUE = "default-agent";

interface AgentSelectorProps {
	/** The saved agent picked, or null when none is. */
	value: WorkspaceRef | null;
	/** Called with the saved agent picked, or null when none is. */
	onChange: (next: WorkspaceRef | null) => void;
	/** Keeps the choices visible but locked while the conversation is busy. */
	disabled?: boolean;
	/** Classes for the picker's outer layout. */
	className?: string;
	/**
	 * Whether the chat is in agent mode, where no saved agent means Default
	 * Agent runs. Names the choice of no saved agent Default Agent, else No
	 * Agent, unless the two are separate choices.
	 */
	isAgentMode?: boolean;
	/** Whether Default Agent is picked, when it is offered beside No Agent. */
	isDefaultAgent?: boolean;
	/**
	 * Offers No Agent and Default Agent as separate choices, and is called
	 * with whether Default Agent is picked each time the choice changes.
	 */
	onDefaultAgentChange?: (isDefaultAgent: boolean) => void;
}

/** Searchable, keyboard-accessible agent selection with a deliberate default. */
export function AgentSelector({
	value,
	onChange,
	disabled,
	className,
	isAgentMode = false,
	isDefaultAgent = false,
	onDefaultAgentChange,
}: AgentSelectorProps) {
	const { t } = useTranslation([
		"mcp",
		"workspace",
		"room",
		"common",
		"agent",
	]);
	const id = useId();
	const offersDefaultAgent = onDefaultAgentChange !== undefined;
	const selectedValue =
		value?.workspace_id ??
		(offersDefaultAgent && isDefaultAgent ? DEFAULT_AGENT_VALUE : "");
	const [search, setSearch] = useState("");
	const debouncedSearch = useDebouncedValue(search);
	const getWorkspaces = useSessionIteratorPixel<App[], App>(
		(limit, offset) =>
			`META | MyProjects(${debouncedSearch ? `filterWord=${JSON.stringify(debouncedSearch)}, ` : ""}projectType=["WORKSPACE"], limit=[${limit}], offset=[${offset}])`,
		(response) => (response.length < 25 ? -1 : Infinity),
		(response) => response,
		{ limit: 25 },
		[debouncedSearch],
	);
	const { setScroll } = useInfiniteScroll({
		disabled: getWorkspaces.isLoading || !getWorkspaces.hasMore,
		onNext: getWorkspaces.next,
	});
	return (
		<div className={cn("flex min-h-0 flex-1 flex-col gap-4", className)}>
			<div className="flex items-center gap-2">
				<InputGroup className="min-w-0 flex-1">
					<InputGroupInput
						aria-label={t("room:menuWorkspace.searchPlaceholder")}
						placeholder={t("room:menuWorkspace.searchPlaceholder")}
						value={search}
						disabled={disabled}
						onChange={(event) => setSearch(event.target.value)}
					/>
					<InputGroupAddon>
						<SearchIcon aria-hidden="true" />
					</InputGroupAddon>
				</InputGroup>
				<Button
					variant="outline"
					size="sm"
					data-testid="agent-selector--create-btn"
					render={
						<a
							href="#/agent/new"
							target="_blank"
							rel="noopener noreferrer"
						/>
					}
					nativeButton={false}
				>
					<PlusIcon aria-hidden="true" />
					{t("workspace:actions.createAgent")}
				</Button>
			</div>
			<div
				ref={setScroll}
				className="min-h-0 flex-1 scrollbar-thin overflow-y-auto"
			>
				<RadioGroup
					aria-label={t("room:form.agentLabel")}
					value={selectedValue}
					disabled={disabled}
					onValueChange={(next) => {
						if (next === DEFAULT_AGENT_VALUE) {
							onChange(null);
							onDefaultAgentChange?.(true);
							return;
						}
						onDefaultAgentChange?.(false);
						if (!next) {
							onChange(null);
							return;
						}
						const agent = getWorkspaces.data.find(
							(item) => item.project_id === next,
						);
						if (agent)
							onChange({
								workspace_id: agent.project_id,
								name:
									agent.project_display_name ||
									agent.project_name,
								external_agent:
									agent.external_agent === "true" ||
									undefined,
							});
					}}
					className="gap-2 p-1"
				>
					<div className="flex items-center gap-3 rounded-lg border p-3">
						<RadioGroupItem id={`${id}-none`} value="" />
						<Label
							htmlFor={`${id}-none`}
							className="min-h-8 flex-1"
						>
							<Bot aria-hidden="true" className="size-4" />
							{t(
								isAgentMode && !offersDefaultAgent
									? "room:modes.defaultAgent"
									: "room:modes.noAgent",
							)}
						</Label>
					</div>
					{offersDefaultAgent && (
						<div className="flex items-center gap-3 rounded-lg border p-3">
							<RadioGroupItem
								id={`${id}-default-agent`}
								value={DEFAULT_AGENT_VALUE}
							/>
							<Label
								htmlFor={`${id}-default-agent`}
								className="min-h-8 flex-1"
							>
								<Bot aria-hidden="true" className="size-4" />
								{t("room:modes.defaultAgent")}
							</Label>
						</div>
					)}
					{value &&
						!getWorkspaces.data.some(
							(item) => item.project_id === value.workspace_id,
						) && (
							<div className="flex items-center gap-3 rounded-lg border p-3">
								<RadioGroupItem
									id={`${id}-selected`}
									value={value.workspace_id}
								/>
								<Label
									htmlFor={`${id}-selected`}
									className="break-words"
								>
									{value.name || value.workspace_id}
								</Label>
							</div>
						)}
					{getWorkspaces.data.map((agent) => {
						const name =
							agent.project_display_name || agent.project_name;
						const permission =
							agent.user_permission === 1
								? "owner"
								: agent.user_permission === 2
									? "editor"
									: "readOnly";
						return (
							<div
								key={agent.project_id}
								className="hover:bg-accent flex items-center gap-3 rounded-lg border p-3"
							>
								<RadioGroupItem
									id={`${id}-${agent.project_id}`}
									value={agent.project_id}
								/>
								<AppCatalogAvatar
									projectId={agent.project_id}
									name={name}
									className="size-10 shrink-0 rounded-md"
								/>
								<Label
									htmlFor={`${id}-${agent.project_id}`}
									className="min-w-0 flex-1 flex-col items-start gap-1"
								>
									<span className="flex flex-wrap items-center gap-2 break-words">
										{name}
										{agent.external_agent === "true" && (
											<Badge variant="outline">
												{t("agent:external.badge")}
											</Badge>
										)}
									</span>
									<Muted className="text-xs">
										{t(`workspace:members.${permission}`)}
									</Muted>
									{agent.description && (
										<Muted className="text-sm break-words">
											{agent.description}
										</Muted>
									)}
								</Label>
								<Button
									variant="ghost"
									size="icon-sm"
									render={
										<a
											href={`#/agent/${agent.project_id}`}
											target="_blank"
											rel="noopener noreferrer"
											aria-label={`${t("agent.openAgentPage")} — ${name}`}
										/>
									}
									nativeButton={false}
								>
									<SquareArrowOutUpRightIcon aria-hidden="true" />
								</Button>
							</div>
						);
					})}
				</RadioGroup>
				{getWorkspaces.isError ? (
					<Alert variant="destructive" className="mt-3">
						<AlertDescription>
							{t("room:settings.agentLoadError")}
						</AlertDescription>
						<Button
							type="button"
							variant="outline"
							size="sm"
							onClick={getWorkspaces.reset}
						>
							{t("room:studio.retry")}
						</Button>
					</Alert>
				) : (
					!getWorkspaces.isLoading &&
					getWorkspaces.data.length === 0 && (
						<Muted className="p-4">
							{t("selector.noAgentsFound")}
						</Muted>
					)
				)}
				{getWorkspaces.isLoading && (
					<div className="flex justify-center p-4">
						<Spinner />
					</div>
				)}
			</div>
		</div>
	);
}
