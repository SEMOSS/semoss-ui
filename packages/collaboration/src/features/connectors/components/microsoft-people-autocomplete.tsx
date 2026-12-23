import { MessagesSquare } from "lucide-react";
import {
	type ComponentProps,
	type ReactNode,
	useEffect,
	useId,
	useRef,
	useState,
} from "react";
import { useTranslation } from "@semoss/i18n";
import { z } from "@semoss/ui/form";
import { Popover, PopoverContent } from "@semoss/ui/popover";
import { cn } from "@semoss/ui/utils";
import { PersonAvatar } from "@/features/collaboration/components/person-avatar";
import { useOptionalCollaborationSession } from "@/features/collaboration/state/collaboration-session.context";
import type { InsightActions } from "@/lib/pixel";
import {
	findMicrosoftChats,
	findMicrosoftPeople,
	loadMicrosoftPeople,
	type MicrosoftChat,
	type MicrosoftPerson,
	searchMicrosoftRecipients,
} from "../api/microsoft-people";

/** Bind the picker to a real textbox so typing and focus stay in the compose field. */
export type MicrosoftPeopleInputBindings = Pick<
	ComponentProps<"input">,
	| "role"
	| "aria-autocomplete"
	| "aria-expanded"
	| "aria-controls"
	| "aria-activedescendant"
	| "onFocus"
	| "onBlur"
	| "onChange"
	| "onKeyDown"
>;

interface RecipientOption {
	key: string;
	label: string;
	detail?: string;
	email?: string;
	select: () => void;
}

const emailAddress = z.email();

/** The same activity-based address suggestions for the Outlook and Teams composers. */
export function MicrosoftPeopleAutocomplete({
	actions,
	query,
	exclude,
	disabled,
	onSelect,
	onSelectChat,
	onSelectSelf,
	includeAccountAsRecipient,
	renderInput,
}: {
	actions: InsightActions;
	query: string;
	exclude: string[];
	disabled?: boolean;
	onSelect: (person: MicrosoftPerson) => void;
	/** Only the Teams composer can target a conversation directly. */
	onSelectChat?: (chat: MicrosoftChat) => void;
	/** Select the user's private Teams chat without treating their address as a group member. */
	onSelectSelf?: (label: string) => void;
	/** Outlook can address a message to the signed-in Microsoft mailbox. */
	includeAccountAsRecipient?: boolean;
	renderInput: (bindings: MicrosoftPeopleInputBindings) => ReactNode;
}) {
	const { t } = useTranslation("room");
	const session = useOptionalCollaborationSession()?.state;
	const listId = useId();
	const anchor = useRef<HTMLDivElement>(null);
	const [requested, setRequested] = useState(false);
	const [active, setActive] = useState<string>();
	const [read, setRead] =
		useState<Awaited<ReturnType<typeof loadMicrosoftPeople>>>();
	const [failed, setFailed] = useState(false);
	const open = requested && !disabled;
	const search = query.trim();
	const searchDirectory = open && search.length >= 2 && search.length <= 128;
	const [directory, setDirectory] = useState<{
		query: string;
		people: MicrosoftPerson[];
		failed?: boolean;
	}>();

	useEffect(() => {
		if (!open) return;
		let current = true;
		setFailed(false);
		loadMicrosoftPeople(actions).then(
			(result) => {
				if (current) setRead(result);
			},
			() => {
				if (current) setFailed(true);
			},
		);
		return () => {
			current = false;
		};
	}, [actions, open]);

	useEffect(() => {
		if (!searchDirectory) return;
		let current = true;
		const timer = window.setTimeout(() => {
			searchMicrosoftRecipients(actions, search).then(
				(people) => {
					if (current) setDirectory({ query: search, people });
				},
				() => {
					if (current)
						setDirectory({
							query: search,
							people: [],
							failed: true,
						});
				},
			);
		}, 250);
		return () => {
			current = false;
			window.clearTimeout(timer);
		};
	}, [actions, search, searchDirectory]);

	const known = (session?.people ?? []).flatMap((person) =>
		person.email &&
		person.lastContact &&
		!person.isSample &&
		!person.automated &&
		!person.neverIngest &&
		person.relationship !== "self"
			? [
					{
						address: person.email,
						name: person.name,
						at: person.lastContact,
					},
				]
			: [],
	);
	const directoryMatch =
		searchDirectory && directory?.query === search ? directory : undefined;
	const people = open
		? findMicrosoftPeople(
				[...known, ...(read?.people ?? [])],
				search,
				[
					...exclude,
					read?.owner ?? "",
					session?.liveProfile?.email ?? "",
				],
				directoryMatch?.people,
			)
		: [];
	const chats =
		open && onSelectChat
			? findMicrosoftChats(
					read?.chats ?? [],
					search,
					read?.owner ?? session?.liveProfile?.email,
				)
			: [];
	const personOptions = (
		onSelectChat && !search ? people.slice(0, 6) : people
	).map(
		(person): RecipientOption => ({
			key: `person:${person.address}`,
			label: person.name || person.address,
			detail: [person.title, person.name && person.address]
				.filter(Boolean)
				.join(" · "),
			email: person.address,
			select: () => onSelect(person),
		}),
	);
	const account = emailAddress.safeParse(read?.owner?.trim().toLowerCase());
	const accountEmail = account.success ? account.data : undefined;
	const profileEmail = session?.liveProfile?.email?.trim().toLowerCase();
	const ownerEmail = accountEmail ?? profileEmail;
	const ownerName =
		accountEmail && profileEmail && accountEmail !== profileEmail
			? accountEmail
			: session?.liveProfile?.name?.trim() || read?.owner?.trim();
	const selfLabel = ownerName
		? t("responseShare.selfRecipient", { name: ownerName })
		: t("responseShare.messageYourself");
	const selfSearch = [
		selfLabel,
		read?.owner,
		session?.liveProfile?.email,
		t("responseShare.messageYourself"),
		"me myself",
	]
		.join(" ")
		.toLowerCase();
	const canEmailSelf =
		includeAccountAsRecipient &&
		accountEmail &&
		!exclude.some(
			(address) => address.trim().toLowerCase() === accountEmail,
		);
	if (
		open &&
		(onSelectSelf || canEmailSelf) &&
		search
			.toLowerCase()
			.split(/[\s,]+/)
			.every((word) => selfSearch.includes(word))
	) {
		personOptions.unshift({
			key: "microsoft:self",
			label: selfLabel,
			detail: ownerEmail !== ownerName ? ownerEmail : undefined,
			email: ownerEmail,
			select: () => {
				if (onSelectSelf) onSelectSelf(selfLabel);
				else if (accountEmail)
					onSelect({ address: accountEmail, name: ownerName });
			},
		});
	}
	const peopleGroup = {
		label: t("responseShare.peopleGroup"),
		options: personOptions,
	};
	const chatsGroup = {
		label: t(
			search
				? "responseShare.matchingChats"
				: "responseShare.recentChats",
		),
		options: chats.map(
			(chat): RecipientOption => ({
				key: `chat:${chat.id}`,
				label: chat.title,
				detail: chat.detail,
				select: () => onSelectChat?.(chat),
			}),
		),
	};
	const groups = (
		search ? [peopleGroup, chatsGroup] : [chatsGroup, peopleGroup]
	).filter((group) => group.options.length);
	const options = groups.flatMap((group) => group.options);
	const selected = options.findIndex((option) => option.key === active);
	function close() {
		setRequested(false);
		setActive(undefined);
	}
	function choose(option: RecipientOption) {
		option.select();
		close();
	}

	return (
		<Popover
			open={open}
			onOpenChange={(next, details) => {
				if (next) return setRequested(true);
				// a press in the compose field keeps the list; the field's own blur closes it
				if (
					details.reason === "outside-press" &&
					details.event.target instanceof Node &&
					anchor.current?.contains(details.event.target)
				)
					return details.cancel();
				close();
			}}
		>
			<div ref={anchor} className="flex min-w-20 flex-1">
				{renderInput({
					role: "combobox",
					"aria-autocomplete": "list",
					"aria-expanded": open,
					"aria-controls": open ? listId : undefined,
					"aria-activedescendant":
						selected >= 0 ? `${listId}-${selected}` : undefined,
					onFocus: () => setRequested(true),
					onBlur: close,
					onChange: () => {
						setRequested(true);
						setActive(undefined);
					},
					onKeyDown: (event) => {
						if (
							event.nativeEvent.isComposing ||
							event.metaKey ||
							event.ctrlKey ||
							event.altKey
						)
							return;
						if (
							event.key === "ArrowDown" ||
							event.key === "ArrowUp"
						) {
							event.preventDefault();
							setRequested(true);
							if (!options.length) return;
							const next =
								event.key === "ArrowDown"
									? (selected + 1) % options.length
									: selected <= 0
										? options.length - 1
										: selected - 1;
							setActive(options[next].key);
							document
								.getElementById(`${listId}-${next}`)
								?.scrollIntoView({ block: "nearest" });
						} else if (open && event.key === "Escape") {
							event.preventDefault();
							event.stopPropagation();
							close();
						} else if (selected >= 0 && event.key === "Enter") {
							event.preventDefault();
							event.stopPropagation();
							choose(options[selected]);
						}
					},
				})}
			</div>
			{/* focus stays in the compose field, which drives the list with aria-activedescendant */}
			<PopoverContent
				anchor={anchor}
				align="start"
				initialFocus={false}
				finalFocus={false}
				className="max-h-96 w-88 max-w-(--available-width) gap-0 overflow-y-auto p-1"
			>
				<div
					id={listId}
					role="listbox"
					aria-label={t(
						onSelectChat
							? "responseShare.searchDestinations"
							: "responseShare.people",
					)}
				>
					{groups.map(({ label, options: entries }) => (
						// biome-ignore lint/a11y/useSemanticElements: listbox option groups use the ARIA group role.
						<div role="group" aria-label={label} key={label}>
							{onSelectChat && (
								<div
									className="text-muted-foreground px-2 py-1 text-xs font-medium"
									aria-hidden="true"
								>
									{label}
								</div>
							)}
							{entries.map((option) => (
								<button
									key={option.key}
									id={`${listId}-${options.indexOf(option)}`}
									type="button"
									role="option"
									tabIndex={-1}
									aria-selected={active === option.key}
									className={cn(
										"hover:bg-muted flex w-full items-center gap-2 rounded-xl px-2 py-1.5 text-start text-sm",
										active === option.key && "bg-muted",
									)}
									onMouseDown={(event) =>
										event.preventDefault()
									}
									onClick={() => choose(option)}
								>
									{onSelectChat &&
										(option.email ? (
											<PersonAvatar
												name={option.label}
												email={option.email}
												className="size-8"
											/>
										) : (
											<span className="bg-muted text-muted-foreground grid size-8 shrink-0 place-items-center rounded-full">
												<MessagesSquare
													className="size-4"
													aria-hidden="true"
												/>
											</span>
										))}
									<span className="min-w-0 flex-1">
										<span
											className="block truncate"
											title={option.label}
										>
											{option.label}
										</span>
										{option.detail && (
											<span
												className="text-muted-foreground block truncate text-xs"
												title={option.detail}
											>
												{option.detail}
											</span>
										)}
									</span>
								</button>
							))}
						</div>
					))}
				</div>
				{(options.length === 0 || directoryMatch?.failed) && (
					<output className="text-muted-foreground block px-2 py-1.5 text-sm">
						{directoryMatch?.failed
							? t("responseShare.directoryUnavailable")
							: searchDirectory && !directoryMatch
								? t("responseShare.directoryLoading")
								: searchDirectory
									? t("responseShare.searchEmpty")
									: failed || read?.activityUnavailable
										? t("responseShare.peopleUnavailable")
										: !read
											? t("responseShare.peopleLoading")
											: t("responseShare.peopleEmpty")}
					</output>
				)}
			</PopoverContent>
		</Popover>
	);
}
