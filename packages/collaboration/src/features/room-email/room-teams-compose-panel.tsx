import { X } from "lucide-react";
import { createElement, useId, useState } from "react";
import { useTranslation } from "@semoss/i18n";
import { Button } from "@semoss/ui/button";
import { Input } from "@semoss/ui/input";
import { toast } from "@semoss/ui/toast";
import { Tooltip, TooltipContent, TooltipTrigger } from "@semoss/ui/tooltip";
import { Muted } from "@semoss/ui/typography";
import {
	useWorkbenchPanel,
	type WorkbenchPanelConfig,
	type WorkbenchPanelProps,
} from "@semoss/workbench";
import { TeamsIcon } from "@/components/common/app-icons";
import {
	sendTeamsChatMessage,
	TEAMS_SELF_CHAT_ID,
} from "@/features/connectors/api/microsoft";
import type {
	MicrosoftChat,
	MicrosoftPerson,
} from "@/features/connectors/api/microsoft-people";
import { MicrosoftPeopleAutocomplete } from "@/features/connectors/components/microsoft-people-autocomplete";
import { readResponseAttachment } from "@/features/messages/api/read-response-attachment";
import type { ResponseAttachment } from "@/features/messages/utils/response-share";
import { useToolWorkbench } from "@/features/tools/tool-workbench.context";
import { TeamsMessageComposer } from "@/features/tools/views/teams-send-approval";
import { TeamsSentMessage } from "@/features/tools/views/teams-sent-message";
import { useRoomEmail } from "./room-email.context";

/** The room workbench tab for sharing one response to Teams. */
export const ROOM_TEAMS_COMPOSE_PANEL_TYPE = "collaboration-teams-compose";

interface TeamsComposeConfig {
	messageId: string;
	body: string;
	attachments?: ResponseAttachment[];
}

function RoomTeamsComposePanel({ id }: WorkbenchPanelProps) {
	const { config } = useWorkbenchPanel<TeamsComposeConfig>(id);
	const { session } = useRoomEmail();
	const { agentId } = useToolWorkbench();
	const { t } = useTranslation("room");
	const pickerId = useId();
	const [query, setQuery] = useState("");
	const [chat, setChat] = useState<MicrosoftChat>();
	const [recipients, setRecipients] = useState<
		{ address: string; name: string }[]
	>([]);
	const [sent, setSent] =
		useState<Awaited<ReturnType<typeof sendTeamsChatMessage>>>();
	const chatId = chat?.id;
	const destinations = chat
		? [{ address: chat.id, name: chat.title }]
		: recipients;

	function addRecipient({ address, name }: MicrosoftPerson) {
		setRecipients((current) =>
			current.some((entry) => entry.address === address)
				? current
				: [...current, { address, name: name || address }],
		);
		setQuery("");
	}

	function selectChat(destination: MicrosoftChat) {
		setChat(destination);
		setQuery("");
	}

	if (sent)
		return (
			<TeamsSentMessage
				result={sent}
				chatTitle={chat?.title}
				recipients={recipients.map(({ address }) => address)}
			/>
		);

	return (
		<TeamsMessageComposer
			responseFiles={config.attachments?.map((file) => ({
				id: `${file.kind}:${file.path}`,
				name: file.name,
				load: () =>
					readResponseAttachment(session.insight, file, agentId),
			}))}
			args={{
				message: config.body,
				...(chatId
					? { chatId }
					: { recipients: recipients.map(({ address }) => address) }),
			}}
			onSend={async (args) => {
				try {
					setSent(
						await sendTeamsChatMessage(
							session.insight.actions,
							args,
						),
					);
					toast.add({
						type: "success",
						title: t("responseShare.sent"),
					});
				} catch (cause) {
					throw new Error(t("responseShare.sendError"), { cause });
				}
			}}
			recipientPicker={(disabled) => (
				<>
					{chatId ? (
						<Muted>{t("responseShare.to")}</Muted>
					) : (
						<label
							htmlFor={pickerId}
							className="text-muted-foreground"
						>
							{t("responseShare.to")}
						</label>
					)}
					{destinations.map(({ address, name }) => (
						<span
							key={address}
							className="bg-secondary text-secondary-foreground inline-flex max-w-full items-center rounded-full ps-2.5"
						>
							<span className="truncate" title={address}>
								{name}
							</span>
							<Tooltip>
								<TooltipTrigger
									render={
										<Button
											type="button"
											variant="ghost"
											size="icon-sm"
											className="rounded-full"
											aria-label={t(
												"responseShare.removeRecipient",
												{ name },
											)}
											disabled={disabled}
											onClick={() => {
												if (chat) {
													setChat(undefined);
													return;
												}
												setRecipients((current) =>
													current.filter(
														(entry) =>
															entry.address !==
															address,
													),
												);
											}}
										/>
									}
								>
									<X aria-hidden="true" />
								</TooltipTrigger>
								<TooltipContent>
									{t("responseShare.removeRecipient", {
										name,
									})}
								</TooltipContent>
							</Tooltip>
						</span>
					))}
					{!chatId && (
						<MicrosoftPeopleAutocomplete
							actions={session.insight.actions}
							query={query}
							exclude={recipients.map(({ address }) => address)}
							disabled={disabled}
							onSelect={addRecipient}
							onSelectSelf={
								recipients.length === 0
									? (title) =>
											selectChat({
												id: TEAMS_SELF_CHAT_ID,
												title,
											})
									: undefined
							}
							onSelectChat={
								recipients.length === 0 ? selectChat : undefined
							}
							renderInput={(bindings) => (
								<Input
									{...bindings}
									id={pickerId}
									className="w-52 max-w-full"
									value={query}
									disabled={disabled}
									autoComplete="off"
									placeholder={t(
										recipients.length
											? "responseShare.peopleSearch"
											: "responseShare.searchDestinations",
									)}
									onChange={(event) => {
										bindings.onChange?.(event);
										setQuery(event.target.value);
									}}
								/>
							)}
						/>
					)}
				</>
			)}
		/>
	);
}

const ROOM_TEAMS_COMPOSE_PANEL: WorkbenchPanelConfig<TeamsComposeConfig> = {
	name: "New Teams Message",
	icon: ({ className }) => createElement(TeamsIcon, { className }),
	content: RoomTeamsComposePanel,
	canRename: false,
	canSplitTab: false,
	mount: "keepAlive",
	matches: (a, b) => a.messageId === b.messageId,
};

/** Mount Teams composition beside the transcript using the existing room dock. */
export const ROOM_TEAMS_COMPOSE_PANEL_COMPONENTS = {
	[ROOM_TEAMS_COMPOSE_PANEL_TYPE]: ROOM_TEAMS_COMPOSE_PANEL,
};
