import {
	ArrowLeftIcon,
	CheckIcon,
	ChevronDownIcon,
	ChevronRightIcon,
	HashIcon,
	UsersIcon,
} from "lucide-react";
import { useRef, useState } from "react";
import { useTranslation } from "@semoss/i18n";
import { Button } from "@semoss/ui/button";
import {
	Command,
	CommandEmpty,
	CommandGroup,
	CommandInput,
	CommandItem,
	CommandList,
} from "@semoss/ui/command";
import { Popover, PopoverContent, PopoverTrigger } from "@semoss/ui/popover";
import { Tooltip, TooltipContent, TooltipTrigger } from "@semoss/ui/tooltip";
import { Muted } from "@semoss/ui/typography";
import { ConnectorViewerStatus } from "../../components/connector-viewer-status";
import { useConnectorQuery } from "../../core/use-connector-query";
import { parseChannels } from "../microsoft.parsers";
import { MICROSOFT_PIXELS } from "../microsoft.pixels";
import type { TeamsTeam } from "../microsoft.types";
import type { TeamsChannelChoice } from "./use-teams-channel-choice";

const PAGE_SIZE = 50;

/** Props for {@link TeamsChannelPicker}. */
interface TeamsChannelPickerProps {
	/** The location currently shown by the viewer. */
	choice: TeamsChannelChoice;
	/** Reconnects Microsoft when browsing requires a new sign-in. */
	onSignIn?: () => Promise<boolean>;
	/** Review files across the browsed team without choosing a channel first. */
	onSelectTeamFiles?: (team: TeamsTeam) => void;
}

/** Search teams, then channels, without navigating until a channel is chosen. */
export const TeamsChannelPicker = ({
	choice,
	onSignIn,
	onSelectTeamFiles,
}: TeamsChannelPickerProps) => {
	const { t } = useTranslation("connectors");
	const [isOpen, setIsOpen] = useState(false);
	const [browsedTeam, setBrowsedTeam] = useState<TeamsTeam | null>(null);
	const [search, setSearch] = useState("");
	const [limit, setLimit] = useState(PAGE_SIZE);
	const inputRef = useRef<HTMLInputElement>(null);
	const triggerRef = useRef<HTMLButtonElement>(null);
	const browseQuery = useConnectorQuery(
		isOpen && browsedTeam && browsedTeam.id !== choice.team?.id
			? MICROSOFT_PIXELS.teamsListChannels(browsedTeam.id)
			: null,
		parseChannels,
	);
	const query = browsedTeam
		? browsedTeam.id === choice.team?.id
			? choice.channelsQuery
			: browseQuery
		: choice.teamsQuery;
	const terms = search.trim().toLocaleLowerCase().split(/\s+/);
	const matches = (query.data ?? []).filter((item) => {
		const text =
			`${item.displayName} ${item.description ?? ""}`.toLocaleLowerCase();
		return terms.every((term) => text.includes(term));
	});
	const searchLabel = t(
		browsedTeam ? "teams.searchChannels" : "teams.searchTeams",
	);
	// the count only helps when there is more to show or a search to clear
	const showFooter =
		query.status === "ready" &&
		(matches.length > limit || search.length > 0);

	const handleBrowseTeam = (team: TeamsTeam | null) => {
		setBrowsedTeam(team);
		setSearch("");
		setLimit(PAGE_SIZE);
	};

	return (
		<Popover
			open={isOpen}
			onOpenChange={(open) => {
				if (open) handleBrowseTeam(choice.team);
				setIsOpen(open);
			}}
		>
			<PopoverTrigger
				render={
					<Button
						ref={triggerRef}
						type="button"
						variant="outline"
						size="sm"
						className="w-fit max-w-full min-w-0 justify-start gap-1.5 font-normal max-md:min-h-11"
						aria-label={
							choice.team
								? t("teams.changeLocation", {
										team: choice.team.displayName,
										channel:
											choice.channel?.displayName ??
											t("teams.chooseChannel"),
									})
								: undefined
						}
					/>
				}
			>
				{choice.team ? (
					<>
						<span className="text-muted-foreground min-w-0 shrink-2 truncate">
							{choice.team.displayName}
						</span>
						<HashIcon
							aria-hidden
							className="text-muted-foreground"
						/>
						<span className="min-w-0 truncate font-medium">
							{choice.channel?.displayName ??
								t("teams.chooseChannel")}
						</span>
					</>
				) : (
					<>
						<UsersIcon
							aria-hidden
							className="text-muted-foreground"
						/>
						<span className="text-muted-foreground min-w-0 truncate">
							{t("teams.chooseTeam")}
						</span>
					</>
				)}
				<ChevronDownIcon
					aria-hidden
					className="text-muted-foreground ms-1"
				/>
			</PopoverTrigger>
			<PopoverContent
				align="start"
				className="flex max-h-(--available-height) w-80 max-w-(--available-width) flex-col overflow-hidden p-0"
				aria-label={t(
					browsedTeam ? "teams.chooseChannel" : "teams.chooseTeam",
				)}
				initialFocus={inputRef}
			>
				{browsedTeam ? (
					<div className="border-border flex shrink-0 flex-wrap items-center gap-1 border-b p-1">
						<Tooltip>
							<TooltipTrigger
								render={
									<Button
										type="button"
										variant="ghost"
										size="icon-sm"
										className="pointer-coarse:min-h-11 pointer-coarse:min-w-11"
										aria-label={t("teams.allTeams")}
										onClick={() => handleBrowseTeam(null)}
									/>
								}
							>
								<ArrowLeftIcon
									aria-hidden
									className="rtl:-scale-x-100"
								/>
							</TooltipTrigger>
							<TooltipContent>
								{t("teams.allTeams")}
							</TooltipContent>
						</Tooltip>
						<span
							className="min-w-0 flex-1 basis-28 truncate text-sm font-medium"
							title={browsedTeam.displayName}
						>
							{browsedTeam.displayName}
						</span>
						{onSelectTeamFiles &&
							query.status === "ready" &&
							!!query.data?.length && (
								<Button
									type="button"
									variant="outline"
									size="sm"
									className="ms-auto pointer-coarse:min-h-11"
									onClick={() => {
										setIsOpen(false);
										// The review dialog must return focus outside the closing picker.
										triggerRef.current?.focus();
										onSelectTeamFiles(browsedTeam);
									}}
								>
									{t("teams.selectTeamFiles")}
								</Button>
							)}
					</div>
				) : null}
				<Command
					key={browsedTeam?.id ?? "teams"}
					shouldFilter={false}
					className="min-h-0"
				>
					<CommandInput
						ref={inputRef}
						autoFocus
						aria-label={searchLabel}
						placeholder={searchLabel}
						value={search}
						onValueChange={(value) => {
							setSearch(value);
							setLimit(PAGE_SIZE);
						}}
					/>
					<CommandList
						className="max-h-72 min-h-0"
						aria-label={searchLabel}
					>
						{query.status === "ready" ? (
							<>
								<CommandEmpty>
									<span className="block px-4">
										{search.trim()
											? t("common.noResults", {
													query: search.trim(),
												})
											: t(
													browsedTeam
														? "teams.noChannels"
														: "teams.noTeams",
												)}
									</span>
								</CommandEmpty>
								<CommandGroup>
									{matches.slice(0, limit).map((item) => {
										const isCurrent = browsedTeam
											? browsedTeam.id ===
													choice.team?.id &&
												item.id === choice.channel?.id
											: item.id === choice.team?.id;
										return (
											<CommandItem
												key={item.id}
												value={item.id}
												title={item.displayName}
												className="min-h-9"
												onSelect={() => {
													if (browsedTeam) {
														choice.chooseLocation(
															browsedTeam.id,
															item.id,
														);
														setIsOpen(false);
													} else
														handleBrowseTeam(item);
												}}
											>
												{browsedTeam ? (
													<HashIcon aria-hidden />
												) : (
													<UsersIcon aria-hidden />
												)}
												<span className="flex min-w-0 flex-1 flex-col">
													<span className="truncate">
														{item.displayName}
													</span>
													{item.description ? (
														<span className="text-muted-foreground truncate text-xs">
															{item.description}
														</span>
													) : null}
												</span>
												{isCurrent ? (
													<>
														<CheckIcon
															aria-hidden
														/>
														<span className="sr-only">
															{t("teams.current")}
														</span>
													</>
												) : null}
												{!browsedTeam ? (
													<ChevronRightIcon
														aria-hidden
														className="text-muted-foreground rtl:-scale-x-100"
													/>
												) : null}
											</CommandItem>
										);
									})}
								</CommandGroup>
							</>
						) : (
							<>
								{query.status === "loading" ? (
									<output className="sr-only">
										{t("common.loading")}
									</output>
								) : null}
								<ConnectorViewerStatus
									query={query}
									serviceName={t("services.teams")}
									onSignIn={onSignIn}
									skeletonRows={4}
								/>
							</>
						)}
					</CommandList>
				</Command>
				{showFooter ? (
					<div className="border-border flex shrink-0 flex-wrap items-center justify-between gap-2 border-t px-3 py-1.5">
						<Muted>
							{t("teams.showingResults", {
								shown: Math.min(limit, matches.length),
								total: matches.length,
							})}
						</Muted>
						{matches.length > limit ? (
							<Button
								type="button"
								variant="ghost"
								size="sm"
								className="pointer-coarse:min-h-11"
								onClick={() =>
									setLimit((previous) => previous + PAGE_SIZE)
								}
							>
								{t("common.showMore")}
							</Button>
						) : null}
						{search ? (
							<Button
								type="button"
								variant="ghost"
								size="sm"
								className="pointer-coarse:min-h-11"
								onClick={() => {
									setSearch("");
									setLimit(PAGE_SIZE);
									inputRef.current?.focus();
								}}
							>
								{t("common.clearSearch")}
							</Button>
						) : null}
					</div>
				) : null}
			</PopoverContent>
		</Popover>
	);
};
