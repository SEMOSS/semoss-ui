import { MoreHorizontal } from "lucide-react";
import { useId, useState } from "react";
import { useNavigate } from "react-router";
import { Button } from "@semoss/ui/button";
import {
	Dialog,
	DialogContent,
	DialogDescription,
	DialogFooter,
	DialogHeader,
	DialogTitle,
} from "@semoss/ui/dialog";
import {
	DropdownMenu,
	DropdownMenuContent,
	DropdownMenuItem,
	DropdownMenuTrigger,
} from "@semoss/ui/dropdown-menu";
import { Label } from "@semoss/ui/label";
import {
	Select,
	SelectContent,
	SelectItem,
	SelectTrigger,
	SelectValue,
} from "@semoss/ui/select";
import { toast } from "@semoss/ui/toast";
import { P } from "@semoss/ui/typography";
import { topicPath } from "@/lib/workspace-paths";
import { topicChangeToastId } from "../live/topic-undo";
import type { Topic } from "../state/collaboration.types";
import { useCollaborationSession } from "../state/collaboration-session.context";

/** Confirm merging this topic into another one or deleting it, or open its checklists and conversation review. */
export function TopicActions({
	topic,
	threadCount,
	onEdit,
	onManageThreads,
	onManageChats,
	onManageFiles,
	onResort,
	onFindConversations,
}: {
	topic: Topic;
	threadCount: number;
	/** Opens the topic editor: name, description, kind and account. */
	onEdit?: () => void;
	/** Opens the checklist of the topic's threads, for adding and removing them by hand. */
	onManageThreads?: () => void;
	/** The same for its chats; absent where no server can save a chat's topic. */
	onManageChats?: () => void;
	/** The same for its OneDrive and Teams files; absent where no server can keep the links. */
	onManageFiles?: () => void;
	/** Re-checks the conversations already in the topic, for after narrowing it. */
	onResort?: () => void;
	/** Opens the review of existing conversations that fit; absent where no server can check them. */
	onFindConversations?: () => void;
}) {
	const { state, dispatch } = useCollaborationSession();
	const navigate = useNavigate();
	const fieldId = useId();
	const [dialog, setDialog] = useState<"merge" | "delete" | null>(null);
	const [targetId, setTargetId] = useState("");
	// the reducer only merges records of the same kind (sample or live)
	const targets = state.topics.filter(
		(other) => other.id !== topic.id && other.isSample === topic.isSample,
	);
	const target = targets.find((other) => other.id === targetId);
	const close = () => {
		setDialog(null);
		setTargetId("");
	};

	return (
		<>
			<DropdownMenu>
				<DropdownMenuTrigger
					render={
						<Button
							variant="outline"
							size="icon-sm"
							aria-label="More topic actions"
						>
							<MoreHorizontal aria-hidden="true" />
						</Button>
					}
				/>
				<DropdownMenuContent align="end">
					{onEdit && (
						<DropdownMenuItem onClick={onEdit}>
							Edit topic...
						</DropdownMenuItem>
					)}
					{onManageThreads && (
						<DropdownMenuItem onClick={onManageThreads}>
							Add or remove emails and Teams chats...
						</DropdownMenuItem>
					)}
					{onManageChats && (
						<DropdownMenuItem onClick={onManageChats}>
							Add or Remove Digital Twin Chats...
						</DropdownMenuItem>
					)}
					{onManageFiles && (
						<DropdownMenuItem onClick={onManageFiles}>
							Add or remove files...
						</DropdownMenuItem>
					)}
					{onFindConversations && (
						<DropdownMenuItem onClick={onFindConversations}>
							Find conversations...
						</DropdownMenuItem>
					)}
					{onResort && (
						<DropdownMenuItem onClick={onResort}>
							Re-sort conversations...
						</DropdownMenuItem>
					)}
					<DropdownMenuItem
						disabled={!targets.length}
						onClick={() => setDialog("merge")}
					>
						Merge into another topic...
					</DropdownMenuItem>
					<DropdownMenuItem
						variant="destructive"
						onClick={() => setDialog("delete")}
					>
						Delete topic
					</DropdownMenuItem>
				</DropdownMenuContent>
			</DropdownMenu>
			<Dialog
				open={dialog === "merge"}
				onOpenChange={(open) => {
					if (!open) close();
				}}
			>
				<DialogContent>
					<DialogHeader>
						<DialogTitle>Merge {topic.name}</DialogTitle>
						<DialogDescription>
							Its {threadCount} threads, people, notes, keywords,
							and rules move to the topic you pick, and{" "}
							{topic.name} is removed.
						</DialogDescription>
					</DialogHeader>
					<div className="space-y-2">
						<Label htmlFor={`${fieldId}-target`}>Merge into</Label>
						<Select
							items={targets.map((other) => ({
								value: other.id,
								label: other.name,
							}))}
							value={targetId}
							onValueChange={setTargetId}
						>
							<SelectTrigger id={`${fieldId}-target`}>
								<SelectValue placeholder="Choose a topic" />
							</SelectTrigger>
							<SelectContent>
								{targets.map((other) => (
									<SelectItem key={other.id} value={other.id}>
										{other.name}
									</SelectItem>
								))}
							</SelectContent>
						</Select>
					</div>
					<P className="text-muted-foreground text-sm">
						Right after, the notice has an Undo that puts it back,
						if nothing else changed meanwhile.
					</P>
					<DialogFooter>
						<Button type="button" variant="outline" onClick={close}>
							Cancel
						</Button>
						<Button
							type="button"
							disabled={!target}
							onClick={() => {
								if (!target) return;
								dispatch({
									type: "topic.merge",
									sourceId: topic.id,
									targetId: target.id,
								});
								close();
								toast.add({
									type: "success",
									title: `Merged ${topic.name} into ${target.name}.`,
									id: topicChangeToastId(topic.id),
								});
								navigate(topicPath(target.id));
							}}
						>
							Merge
						</Button>
					</DialogFooter>
				</DialogContent>
			</Dialog>
			<Dialog
				open={dialog === "delete"}
				onOpenChange={(open) => {
					if (!open) close();
				}}
			>
				<DialogContent>
					<DialogHeader>
						<DialogTitle>Delete {topic.name}?</DialogTitle>
						<DialogDescription>
							Its notes, people, and rules are removed, and{" "}
							{threadCount} threads lose this topic. The threads
							themselves stay.
						</DialogDescription>
					</DialogHeader>
					<P className="text-muted-foreground text-sm">
						Right after, the notice has an Undo that puts it back,
						if nothing else changed meanwhile.
					</P>
					<DialogFooter>
						<Button type="button" variant="outline" onClick={close}>
							Cancel
						</Button>
						<Button
							type="button"
							variant="destructive"
							onClick={() => {
								dispatch({
									type: "topic.delete",
									topicId: topic.id,
								});
								close();
								toast.add({
									type: "success",
									title: `Deleted ${topic.name}.`,
									id: topicChangeToastId(topic.id),
								});
								navigate("/work/topics");
							}}
						>
							Delete topic
						</Button>
					</DialogFooter>
				</DialogContent>
			</Dialog>
		</>
	);
}
