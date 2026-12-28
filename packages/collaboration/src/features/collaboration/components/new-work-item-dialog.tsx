import { Plus } from "lucide-react";
import { type FormEvent, useState } from "react";
import { useInsight } from "@semoss/sdk/react";
import { Button } from "@semoss/ui/button";
import {
	Dialog,
	DialogContent,
	DialogDescription,
	DialogFooter,
	DialogHeader,
	DialogTitle,
	DialogTrigger,
} from "@semoss/ui/dialog";
import { Field, FieldError, FieldLabel } from "@semoss/ui/field";
import { Input } from "@semoss/ui/input";
import { Spinner } from "@semoss/ui/spinner";
import { createWorkItem } from "../api/work-items";
import { useWorkChanged } from "../state/collaboration-session.context";

/** "New task": asks for a name, makes the task, then tells the list and every view of work. */
export function NewWorkItemDialog({ onCreated }: { onCreated?: () => void }) {
	const { actions } = useInsight();
	const { markWorkChanged } = useWorkChanged();
	const [isOpen, setIsOpen] = useState(false);
	const [title, setTitle] = useState("");
	const [isSaving, setIsSaving] = useState(false);
	const [error, setError] = useState("");
	const handleOpenChange = (open: boolean) => {
		setIsOpen(open);
		if (open) {
			setTitle("");
			setError("");
		}
	};
	const handleSubmit = async (event: FormEvent) => {
		event.preventDefault();
		const name = title.trim();
		if (!name) return;
		setIsSaving(true);
		setError("");
		try {
			await createWorkItem(actions, { title: name });
			setIsOpen(false);
			markWorkChanged();
			onCreated?.();
		} catch (cause) {
			setError(cause instanceof Error ? cause.message : String(cause));
		} finally {
			setIsSaving(false);
		}
	};
	return (
		<Dialog open={isOpen} onOpenChange={handleOpenChange}>
			<DialogTrigger
				render={
					<Button size="sm" className="pointer-coarse:min-h-11">
						<Plus aria-hidden="true" />
						New task
					</Button>
				}
			/>
			<DialogContent>
				<form className="space-y-4" onSubmit={handleSubmit}>
					<DialogHeader>
						<DialogTitle>New task</DialogTitle>
						<DialogDescription>
							Name the outcome you are working toward. It is added
							to your Microsoft To Do tasks. Add steps once it is
							made.
						</DialogDescription>
					</DialogHeader>
					<Field data-invalid={error ? true : undefined}>
						<FieldLabel htmlFor="new-work-item-title">
							Task name
						</FieldLabel>
						<Input
							id="new-work-item-title"
							autoFocus
							placeholder="Ship the 6.0.0 release"
							aria-invalid={error ? true : undefined}
							value={title}
							onChange={(event) => setTitle(event.target.value)}
						/>
						{error ? (
							<FieldError>
								The task was not made: {error}
							</FieldError>
						) : null}
					</Field>
					<DialogFooter className="flex-col sm:flex-row">
						<Button
							type="button"
							variant="secondary"
							disabled={isSaving}
							onClick={() => setIsOpen(false)}
						>
							Cancel
						</Button>
						<Button
							type="submit"
							disabled={isSaving || !title.trim()}
						>
							{isSaving && <Spinner className="size-4" />}
							Add task
						</Button>
					</DialogFooter>
				</form>
			</DialogContent>
		</Dialog>
	);
}
