import { useId, useState } from "react";
import { Link, useParams } from "react-router";
import { Button } from "@semoss/ui/button";
import { Label } from "@semoss/ui/label";
import {
	Select,
	SelectContent,
	SelectItem,
	SelectTrigger,
	SelectValue,
} from "@semoss/ui/select";
import { Switch } from "@semoss/ui/switch";
import { P, Small } from "@semoss/ui/typography";
import { dateLabel } from "../date-label";
import { selectTopicIgnores } from "../state/collaboration.selectors";
import { isFollowed } from "../state/collaboration.types";
import { useCollaborationSession } from "../state/collaboration-session.context";
import { memoriesAbout } from "../state/memory";
import { CollaborationPageHeader } from "./collaboration-page-header";
import { CollaborationSurface } from "./collaboration-surface";
import { MemoryList } from "./memory-list";
import { PersonAvatar } from "./person-avatar";
import { Section } from "./section";
import { TextEntryForm } from "./text-entry-form";
import { ThreadMenu } from "./thread-menu";
import { TopicChip } from "./topic-chip";
import { itemPath, useWorkItems } from "./work-items-list";

/** Contact settings apply consistently to topic memberships and future context. */
export function PersonDetail() {
	const { personId } = useParams();
	const fieldId = useId();
	const { state, dispatch } = useCollaborationSession();
	const [topicToAdd, setTopicToAdd] = useState("");
	const { items } = useWorkItems();
	const person = state.people.find((candidate) => candidate.id === personId);
	if (!person)
		return (
			<CollaborationSurface
				header={<CollaborationPageHeader title="Person" />}
			>
				<P className="text-muted-foreground p-6">
					Person not found in this session.
				</P>
			</CollaborationSurface>
		);
	const topics = state.topics.filter((topic) =>
		topic.people.some(
			(member) =>
				member.personId === person.id && member.state === "member",
		),
	);
	// set on each topic's People; a VIP there is always a member
	const vipTopics = topics.filter((topic) =>
		topic.people.some(
			(member) => member.personId === person.id && member.vip === true,
		),
	);
	const ignoredTopics = state.topics.filter((topic) =>
		selectTopicIgnores(state.rules, topic.id).some(
			(rule) => rule.personId === person.id,
		),
	);
	const available = state.topics.filter(
		(topic) =>
			topic.isSample === person.isSample &&
			!topics.some((member) => member.id === topic.id),
	);
	const threads = state.threads.filter((thread) =>
		thread.participants.some(
			(participant) => participant.personId === person.id,
		),
	);
	// work items with a step this person owes
	const owed = (items ?? []).flatMap((item) => {
		const step = item.proposed
			? undefined
			: item.openSteps.find((s) => s.assigneeId === person.id);
		return step ? [{ item, step }] : [];
	});
	const memories = memoriesAbout(state.memories, {
		type: "person",
		id: person.id,
	});
	return (
		<CollaborationSurface
			header={
				<CollaborationPageHeader
					title={
						<span className="flex min-w-0 items-center gap-3">
							<PersonAvatar
								name={person.name}
								initials={person.initials}
								email={person.email}
							/>
							<span className="min-w-0 break-words">
								{person.name}
							</span>
						</span>
					}
					description={
						<>
							{person.title}
							{person.title ? " \u00b7 " : ""}
							{state.accounts.find(
								(account) => account.id === person.accountId,
							)?.name || "No account"}
						</>
					}
				>
					<div className="text-muted-foreground flex flex-wrap items-center gap-x-3 gap-y-2 text-sm">
						<span className="min-w-0 break-words">
							{person.email || "Email unavailable"}
						</span>
						<span>
							Last contact {dateLabel(person.lastContact)}
						</span>
					</div>
				</CollaborationPageHeader>
			}
			asideTitle="Person context"
			aside={
				<>
					<Section title="How you work together" variant="card">
						<div className="grid grid-cols-2 gap-2">
							{[
								["Threads", threads.length],
								["Topics", topics.length],
							].map(([label, count]) => (
								<div
									key={label}
									className="bg-muted/60 rounded-lg px-3 py-2"
								>
									<P className="text-lg font-medium tabular-nums">
										{count}
									</P>
									<Small className="text-muted-foreground text-xs font-normal">
										{label}
									</Small>
								</div>
							))}
						</div>
						<Small className="text-muted-foreground text-xs leading-5 font-normal">
							Topics and threads linked to this person.
						</Small>
					</Section>
					<Section
						title={`Waiting on ${person.name.split(" ")[0]}`}
						variant="card"
					>
						{owed.map(({ item, step }) => (
							<div
								key={item.id}
								className="space-y-1 border-b pb-3 last:border-0 last:pb-0"
							>
								<Link
									className="text-sm break-words hover:underline"
									to={itemPath(item)}
								>
									{item.title}
								</Link>
								<Small className="text-muted-foreground block text-xs font-normal break-words">
									{step.text}
								</Small>
							</div>
						))}
						{!owed.length && (
							<Small className="text-muted-foreground text-xs font-normal">
								No work waits on this person.
							</Small>
						)}
					</Section>
				</>
			}
		>
			<div>
				<Section
					title="Relationship"
					className="space-y-3 border-b px-4 py-4 md:px-6"
				>
					<TextEntryForm
						key={person.id}
						label="Relationship"
						initialValue={person.relationship}
						submitLabel="Save relationship"
						onSave={(relationship) =>
							dispatch({
								type: "person.save",
								personId: person.id,
								changes: { relationship },
							})
						}
					/>
					<div className="flex items-center justify-between gap-4 py-1">
						<Label htmlFor={`${fieldId}-person-follow`}>
							Follow
						</Label>
						<Switch
							id={`${fieldId}-person-follow`}
							checked={isFollowed(person)}
							disabled={person.vip}
							onCheckedChange={(on) =>
								dispatch({
									type: "person.save",
									personId: person.id,
									changes: {
										follow: on ? "following" : "declined",
									},
								})
							}
						/>
					</div>
					<div className="flex items-center justify-between gap-4 py-1">
						<Label htmlFor={`${fieldId}-person-vip`}>VIP</Label>
						<Switch
							id={`${fieldId}-person-vip`}
							checked={person.vip}
							onCheckedChange={(vip) =>
								dispatch({
									type: "person.save",
									personId: person.id,
									changes: vip
										? { vip, follow: "following" }
										: { vip },
								})
							}
						/>
					</div>
					<div className="flex items-center justify-between gap-4 py-1">
						<Label htmlFor={`${fieldId}-person-excluded`}>
							Keep From Your Digital Twin
						</Label>
						<Switch
							id={`${fieldId}-person-excluded`}
							checked={person.neverIngest}
							onCheckedChange={(neverIngest) =>
								dispatch({
									type: "person.save",
									personId: person.id,
									changes: { neverIngest },
								})
							}
						/>
					</div>
					<Small className="text-muted-foreground text-xs leading-5 font-normal">
						This preference does not delete provider messages or
						existing conversations.
					</Small>
					{person.neverIngest && memories.length > 0 && (
						<div className="border-border space-y-2 rounded-lg border p-3">
							<Small className="block text-sm leading-6 font-normal">
								Your Digital Twin no longer sees the{" "}
								{memories.length === 1
									? "memory"
									: `${memories.length} memories`}{" "}
								about {person.name}.
							</Small>
							<Button
								variant="outline"
								size="sm"
								onClick={() => {
									for (const memory of memories)
										dispatch({
											type: "memory.delete",
											memoryId: memory.id,
										});
								}}
							>
								Delete {memories.length === 1 ? "it" : "them"}
							</Button>
						</div>
					)}
				</Section>
				<Section
					title="What Your Digital Twin Remembers"
					className="space-y-3 border-b px-4 py-4 md:px-6"
				>
					<MemoryList
						memories={memories}
						emptyText={`Facts about ${person.name} that your Digital Twin keeps across threads.`}
						addLabel={`New memory about ${person.name}`}
						about={{ type: "person", id: person.id }}
						isSample={person.isSample}
					/>
				</Section>
				<Section
					title="Topics"
					className="space-y-3 border-b px-4 py-4 md:px-6"
				>
					<div className="flex flex-wrap gap-2">
						{topics.map((topic) => (
							<TopicChip
								key={topic.id}
								topic={topic}
								removeLabel={`Remove ${person.name} from ${topic.short}`}
								onRemove={() =>
									dispatch({
										type: "topic.person",
										topicId: topic.id,
										personId: person.id,
										state: "removed",
									})
								}
							/>
						))}
					</div>
					{vipTopics.length > 0 && (
						<div className="flex flex-wrap items-center gap-2">
							<Small className="text-muted-foreground text-xs font-normal">
								VIP in
							</Small>
							{vipTopics.map((topic) => (
								<TopicChip key={topic.id} topic={topic} />
							))}
						</div>
					)}
					{ignoredTopics.length > 0 && (
						<div className="flex flex-wrap items-center gap-2">
							<Small className="text-muted-foreground text-xs font-normal">
								Ignored in
							</Small>
							{ignoredTopics.map((topic) => (
								<TopicChip key={topic.id} topic={topic} />
							))}
						</div>
					)}
					{available.length > 0 && (
						<div className="flex flex-wrap items-center gap-2">
							<Label
								htmlFor={`${fieldId}-person-add-topic`}
								className="sr-only"
							>
								Add topic
							</Label>
							<Select
								items={available.map((topic) => ({
									value: topic.id,
									label: topic.short,
								}))}
								value={topicToAdd}
								onValueChange={setTopicToAdd}
							>
								<SelectTrigger
									id={`${fieldId}-person-add-topic`}
									className="h-9 w-full sm:w-auto"
								>
									<SelectValue placeholder="Choose a topic" />
								</SelectTrigger>
								<SelectContent>
									{available.map((topic) => (
										<SelectItem
											key={topic.id}
											value={topic.id}
										>
											{topic.short}
										</SelectItem>
									))}
								</SelectContent>
							</Select>
							<Button
								variant="outline"
								size="sm"
								disabled={
									!available.some(
										(topic) => topic.id === topicToAdd,
									)
								}
								onClick={() => {
									dispatch({
										type: "topic.person",
										topicId: topicToAdd,
										personId: person.id,
										state: "member",
									});
									setTopicToAdd("");
								}}
							>
								Add
							</Button>
						</div>
					)}
				</Section>
				<Section
					title={`Threads with ${person.name}`}
					className="space-y-3 px-4 py-4 md:px-6"
					action={
						<Small className="text-muted-foreground text-xs font-normal">
							{threads.length}
						</Small>
					}
				>
					{threads.map((thread) => {
						const participant = thread.participants.find(
							(candidate) => candidate.personId === person.id,
						);
						return (
							<ThreadMenu key={thread.id} thread={thread}>
								{(menu) => (
									<div className="flex items-center justify-between gap-3 border-b pb-3 last:border-0">
										<div className="min-w-0 flex-1">
											<Link
												className="text-sm font-medium break-words hover:underline"
												to={`/brain/threads/${encodeURIComponent(thread.id)}`}
											>
												{thread.subject}
											</Link>
											<Small className="text-muted-foreground mt-1 text-xs font-normal">
												{thread.channel} {"\u00b7"}{" "}
												{participant?.role}
												{participant?.included &&
												!person.neverIngest
													? ""
													: " \u00b7 Excluded"}
											</Small>
										</div>
										<Switch
											checked={
												Boolean(
													participant?.included,
												) && !person.neverIngest
											}
											disabled={person.neverIngest}
											aria-label={`Include ${person.name} in ${thread.subject}`}
											onCheckedChange={(included) =>
												dispatch({
													type: "thread.participant",
													threadId: thread.id,
													personId: person.id,
													included,
												})
											}
										/>
										{menu}
									</div>
								)}
							</ThreadMenu>
						);
					})}
					{!threads.length && (
						<P className="text-muted-foreground text-sm">
							No threads with this person.
						</P>
					)}
				</Section>
			</div>
		</CollaborationSurface>
	);
}
