import { useId, useState } from "react";
import { useSearchParams } from "react-router";
import { Button } from "@semoss/ui/button";
import { Card } from "@semoss/ui/card";
import {
	Dialog,
	DialogContent,
	DialogDescription,
	DialogFooter,
	DialogHeader,
	DialogTitle,
	DialogTrigger,
} from "@semoss/ui/dialog";
import { Input } from "@semoss/ui/input";
import { Label } from "@semoss/ui/label";
import {
	Select,
	SelectContent,
	SelectItem,
	SelectTrigger,
	SelectValue,
} from "@semoss/ui/select";
import { Switch } from "@semoss/ui/switch";
import { Tabs, TabsList, TabsTrigger } from "@semoss/ui/tabs";
import { Textarea } from "@semoss/ui/textarea";
import { P, Small } from "@semoss/ui/typography";
import { LearnedHistory } from "@/features/learning/learned-history";
import type { Memory } from "../state/collaboration.types";
import { useCollaborationSession } from "../state/collaboration-session.context";
import { isListed, MEMORY_MAX_CHARS, refLabel } from "../state/memory";
import { CollaborationPageHeader } from "./collaboration-page-header";
import { CollaborationSurface } from "./collaboration-surface";
import { MemoryRow } from "./memory-list";
import { Section } from "./section";

const FILTERS = [
	{ id: "all", label: "All" },
	{ id: "preferences", label: "Preferences" },
	{ id: "people", label: "People" },
	{ id: "topics", label: "Topics and accounts" },
	{ id: "threads", label: "Threads" },
	{ id: "learned", label: "Learned" },
	{ id: "suggested", label: "Suggestions" },
] as const;

type Filter = (typeof FILTERS)[number]["id"];

function matches(memory: Memory, filter: Filter): boolean {
	switch (filter) {
		case "all":
			return true;
		case "preferences":
			return memory.kind === "preference";
		case "people":
			return memory.about.some((ref) => ref.type === "person");
		case "topics":
			return memory.about.some(
				(ref) => ref.type === "topic" || ref.type === "account",
			);
		case "threads":
			return memory.about.some((ref) => ref.type === "thread");
		case "learned":
			return memory.state === "active" && !memory.confirmed;
		case "suggested":
			return memory.state === "suggested";
	}
}

/** Everything the thread assistant keeps across threads, with the switches that control it. */
export function BrainMemory() {
	const fieldId = useId();
	const { state, dispatch } = useCollaborationSession();
	const [filter, setFilter] = useState<Filter>("all");
	const [query, setQuery] = useState("");
	const [search, setSearch] = useSearchParams();
	const isHistory = search.get("view") === "learned";
	const listed = state.memories.filter(isListed);
	const words = query.trim().toLowerCase();
	const shown = listed
		.filter((memory) => matches(memory, filter))
		.filter(
			(memory) =>
				!words ||
				[
					memory.text,
					...memory.about.map((ref) => refLabel(state, ref)),
				].some((text) => text.toLowerCase().includes(words)),
		)
		.sort(
			(a, b) =>
				Number(b.pinned) - Number(a.pinned) ||
				Number(b.state === "suggested") -
					Number(a.state === "suggested") ||
				b.updatedAt.localeCompare(a.updatedAt),
		);
	const memory = state.settings.memory;
	return (
		<CollaborationSurface
			header={
				<CollaborationPageHeader
					title="Memory"
					description="What your Digital Twin keeps for you across threads: your preferences, and facts about people, topics, and threads."
				/>
			}
			aside={
				<>
					<Section title="Settings" variant="card">
						<div className="flex items-center justify-between gap-4">
							<Label htmlFor={`${fieldId}-use`}>
								Use memory in chats
							</Label>
							<Switch
								id={`${fieldId}-use`}
								checked={memory.use}
								onCheckedChange={(use) =>
									dispatch({
										type: "settings.save",
										changes: { memory: { ...memory, use } },
									})
								}
							/>
						</div>
						<Small className="text-muted-foreground block text-xs leading-5 font-normal">
							Off: your Digital Twin neither reads nor saves
							memories. Your memories stay here.
						</Small>
						<div className="flex items-center justify-between gap-4">
							<Label htmlFor={`${fieldId}-learn`}>
								Learn from my chats
							</Label>
							<Switch
								id={`${fieldId}-learn`}
								checked={memory.use && memory.learn}
								disabled={!memory.use}
								onCheckedChange={(learn) =>
									dispatch({
										type: "settings.save",
										changes: {
											memory: { ...memory, learn },
										},
									})
								}
							/>
						</div>
						<Small className="text-muted-foreground block text-xs leading-5 font-normal">
							Shortly after you write in a chat, your Digital Twin
							saves what is worth keeping and updates what it
							learned before. It asks in Review before changing a
							memory you wrote or confirmed. What it learned lists
							each change, with Undo.
						</Small>
					</Section>
					<Section title="How memory works" variant="card">
						<P className="text-muted-foreground text-xs leading-5">
							When you tell your Digital Twin something lasting,
							it saves it. Some saves show in the chat, where you
							can undo them; the rest are saved shortly after and
							listed under Learned. What it learned stays
							background until you confirm it: it never adds a
							recipient or sends anything because of an
							unconfirmed memory.
						</P>
						<P className="text-muted-foreground text-xs leading-5">
							Type /remember and a sentence in any chat to save it
							yourself.
						</P>
					</Section>
					<DeleteAllMemories count={listed.length} />
				</>
			}
			asideTitle="Memory settings"
		>
			<Card className="gap-0 p-0">
				<div className="border-b p-4 md:px-6">
					<Tabs
						value={isHistory ? "learned" : "memories"}
						onValueChange={(view) =>
							setSearch(view === "learned" ? { view } : {}, {
								replace: true,
							})
						}
					>
						<TabsList
							variant="line"
							className="w-full flex-wrap justify-start"
						>
							<TabsTrigger
								value="memories"
								className="flex-none pointer-coarse:min-h-11"
							>
								Memories
							</TabsTrigger>
							<TabsTrigger
								value="learned"
								className="flex-none pointer-coarse:min-h-11"
							>
								What it learned
							</TabsTrigger>
						</TabsList>
					</Tabs>
				</div>
				{isHistory ? (
					<LearnedHistory />
				) : (
					<>
						<div className="space-y-4 border-b p-4 md:px-6">
							<NewMemoryForm />
						</div>
						<div className="space-y-3 border-b p-4 md:px-6">
							<Label
								htmlFor={`${fieldId}-search`}
								className="sr-only"
							>
								Search memories
							</Label>
							<Input
								id={`${fieldId}-search`}
								type="search"
								placeholder="Search memories"
								value={query}
								onChange={(event) =>
									setQuery(event.target.value)
								}
							/>
							<Tabs
								value={filter}
								onValueChange={(value) =>
									setFilter(value as Filter)
								}
							>
								<TabsList
									variant="line"
									className="w-full flex-wrap justify-start"
								>
									{FILTERS.map(({ id, label }) => (
										<TabsTrigger
											key={id}
											value={id}
											className="flex-none pointer-coarse:min-h-11"
										>
											{label} (
											{
												listed.filter((item) =>
													matches(item, id),
												).length
											}
											)
										</TabsTrigger>
									))}
								</TabsList>
							</Tabs>
						</div>
						<div className="px-4 md:px-6">
							{shown.map((item) => (
								<MemoryRow
									key={item.id}
									memory={item}
									allowPin
								/>
							))}
							{!shown.length && (
								<P className="text-muted-foreground py-6 text-sm">
									{listed.length
										? "No memory matches."
										: "No memories yet. Tell your Digital Twin something lasting in a thread, or add one above."}
								</P>
							)}
						</div>
					</>
				)}
			</Card>
		</CollaborationSurface>
	);
}

// a memory that applies everywhere; memories about a person, topic, or thread are added on its page
function NewMemoryForm() {
	const fieldId = useId();
	const { dispatch } = useCollaborationSession();
	const [kind, setKind] = useState<Memory["kind"]>("preference");
	const [text, setText] = useState("");
	const [error, setError] = useState("");
	return (
		<form
			className="space-y-3"
			noValidate
			onSubmit={(event) => {
				event.preventDefault();
				const value = text.trim();
				if (!value) {
					setError("Write the memory first.");
					return;
				}
				dispatch({
					type: "memory.save",
					memory: { kind, text: value.slice(0, MEMORY_MAX_CHARS) },
				});
				setText("");
				setError("");
			}}
		>
			<div className="space-y-2">
				<Label htmlFor={`${fieldId}-text`}>New memory</Label>
				<Textarea
					id={`${fieldId}-text`}
					value={text}
					maxLength={MEMORY_MAX_CHARS}
					placeholder="For example: Keep status emails to three bullets."
					aria-invalid={Boolean(error)}
					aria-describedby={error ? `${fieldId}-error` : undefined}
					onChange={(event) => setText(event.target.value)}
				/>
				{error && (
					<Small
						id={`${fieldId}-error`}
						className="text-destructive block text-xs"
					>
						{error}
					</Small>
				)}
			</div>
			<div className="flex flex-wrap items-center gap-2">
				<Label htmlFor={`${fieldId}-kind`} className="sr-only">
					Kind
				</Label>
				<Select
					items={[
						{
							value: "preference",
							label: "Preference: how I want things done",
						},
						{ value: "fact", label: "Fact: something true" },
					]}
					value={kind}
					onValueChange={(value) =>
						setKind(value === "fact" ? "fact" : "preference")
					}
				>
					<SelectTrigger
						id={`${fieldId}-kind`}
						className="w-auto max-w-full min-w-0"
					>
						<SelectValue className="min-w-0 overflow-hidden" />
					</SelectTrigger>
					<SelectContent>
						<SelectItem value="preference">
							Preference: how I want things done
						</SelectItem>
						<SelectItem value="fact">
							Fact: something true
						</SelectItem>
					</SelectContent>
				</Select>
				<Button type="submit" variant="outline" size="sm">
					Add
				</Button>
			</div>
		</form>
	);
}

function DeleteAllMemories({ count }: { count: number }) {
	const { dispatch } = useCollaborationSession();
	const [isOpen, setIsOpen] = useState(false);
	return (
		<Dialog open={isOpen} onOpenChange={setIsOpen}>
			<DialogTrigger
				render={
					<Button variant="outline" disabled={!count}>
						Delete all memories
					</Button>
				}
			/>
			<DialogContent>
				<DialogHeader>
					<DialogTitle>Delete all {count} memories?</DialogTitle>
					<DialogDescription>
						Your Digital Twin forgets everything here, including
						suggestions. Your threads, topics, and people stay. This
						cannot be undone.
					</DialogDescription>
				</DialogHeader>
				<DialogFooter>
					<Button variant="outline" onClick={() => setIsOpen(false)}>
						Cancel
					</Button>
					<Button
						variant="destructive"
						onClick={() => {
							dispatch({ type: "memory.clear" });
							setIsOpen(false);
						}}
					>
						Delete all
					</Button>
				</DialogFooter>
			</DialogContent>
		</Dialog>
	);
}
