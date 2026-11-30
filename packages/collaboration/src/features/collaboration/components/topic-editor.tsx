import { type RefObject, useId } from "react";
import {
	Button,
	Dialog,
	DialogContent,
	DialogDescription,
	DialogFooter,
	DialogHeader,
	DialogTitle,
	Form,
	FormInput,
	FormSelect,
	FormTextarea,
	Label,
	SelectItem,
	toast,
	useForm,
	z,
	zodResolver,
} from "@semoss/ui/next";
import type { Topic } from "../state/collaboration.types";
import { useCollaborationSession } from "../state/collaboration-session.context";
import { parseTopicColor } from "../topic-color";
import { TopicDot } from "./topic-dot";

const schema = z.object({
	name: z.string().trim().min(1, "Name is required."),
	short: z.string().trim().min(1, "Short name is required."),
	description: z.string(),
	kind: z.enum(["client", "internal", "event", "personal"]),
	accountId: z.string(),
	// empty means automatic: the color is hashed from the topic id
	color: z.string(),
});

/** Creates or edits a topic in the current session. */
export function TopicEditor({
	topic,
	onClose,
	returnFocusRef,
	onFindConversations,
}: {
	topic?: Topic;
	onClose: () => void;
	returnFocusRef: RefObject<HTMLButtonElement | null>;
	/** Offered after an edit that changes what Brain matches conversations on. */
	onFindConversations?: () => void;
}) {
	const { state, dispatch } = useCollaborationSession();
	const form = useForm<z.infer<typeof schema>>({
		resolver: zodResolver(schema),
		defaultValues: {
			name: topic?.name ?? "",
			short: topic?.short ?? "",
			description: topic?.description ?? "",
			kind: topic?.kind ?? "internal",
			accountId: topic?.accountId ?? "none",
			color: parseTopicColor(topic?.color) ?? "",
		},
	});
	const errorId = useId();
	const colorId = useId();
	const color = form.watch("color");
	return (
		<Dialog
			open
			onOpenChange={(open) => {
				if (!open) onClose();
			}}
		>
			<DialogContent
				className="max-h-dvh overflow-y-auto"
				onCloseAutoFocus={(event) => {
					event.preventDefault();
					returnFocusRef.current?.focus();
				}}
			>
				<DialogHeader>
					<DialogTitle>
						{topic ? "Edit topic" : "New topic"}
					</DialogTitle>
					<DialogDescription>
						A topic gathers the conversations, people and work about
						one thing.
					</DialogDescription>
				</DialogHeader>
				<Form
					form={form}
					className="space-y-4"
					onSubmit={(values) => {
						const accountId =
							values.accountId === "none"
								? null
								: values.accountId;
						dispatch({
							type: "topic.save",
							topic: {
								...values,
								id: topic?.id,
								accountId,
								isSample: topic?.isSample ?? false,
							},
						});
						onClose();
						if (
							topic &&
							onFindConversations &&
							(values.name !== topic.name ||
								values.description !== topic.description ||
								accountId !== topic.accountId)
						)
							toast.success("Topic saved", {
								description:
									"Other conversations may fit it now.",
								action: {
									label: "Find conversations",
									onClick: onFindConversations,
								},
							});
					}}
				>
					<FormInput
						name="name"
						label="Name (required)"
						required
						aria-describedby={`${errorId}-name`}
					/>
					<span className="sr-only" id={`${errorId}-name`}>
						{form.formState.errors.name?.message}
					</span>
					<FormInput
						name="short"
						label="Short name (required)"
						required
						aria-describedby={`${errorId}-short`}
					/>
					<span className="sr-only" id={`${errorId}-short`}>
						{form.formState.errors.short?.message}
					</span>
					<FormTextarea name="description" label="Description" />
					<div className="space-y-2">
						<Label htmlFor={colorId}>Color</Label>
						<div className="flex items-center gap-3">
							{color ? (
								<TopicDot
									topic={{ id: topic?.id ?? "", color }}
									className="size-5 rounded-full"
								/>
							) : topic ? (
								<TopicDot
									topic={{ id: topic.id, color: "" }}
									className="size-5 rounded-full"
								/>
							) : (
								<span
									aria-hidden="true"
									className="bg-muted size-5 shrink-0 rounded-full"
								/>
							)}
							<input
								id={colorId}
								type="color"
								value={color || "#3b82f6"}
								onChange={(event) =>
									form.setValue("color", event.target.value, {
										shouldDirty: true,
									})
								}
								className="border-input h-8 w-12 cursor-pointer rounded border bg-transparent p-0.5"
							/>
							<Button
								type="button"
								variant="ghost"
								size="sm"
								disabled={!color}
								onClick={() =>
									form.setValue("color", "", {
										shouldDirty: true,
									})
								}
							>
								Use automatic color
							</Button>
						</div>
					</div>
					<FormSelect name="kind" label="Kind">
						<SelectItem value="internal">Internal</SelectItem>
						<SelectItem value="client">Client</SelectItem>
						<SelectItem value="event">Event</SelectItem>
						<SelectItem value="personal">Personal</SelectItem>
					</FormSelect>
					<FormSelect name="accountId" label="Account">
						<SelectItem value="none">No account</SelectItem>
						{state.accounts.map((account) => (
							<SelectItem key={account.id} value={account.id}>
								{account.name}
							</SelectItem>
						))}
					</FormSelect>
					<DialogFooter>
						<Button
							type="button"
							variant="outline"
							onClick={onClose}
						>
							Cancel
						</Button>
						<Button type="submit">
							{topic ? "Save topic" : "Create topic"}
						</Button>
					</DialogFooter>
				</Form>
			</DialogContent>
		</Dialog>
	);
}
