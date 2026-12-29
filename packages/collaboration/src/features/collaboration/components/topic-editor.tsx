import { type RefObject, useId } from "react";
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
	Form,
	FormInput,
	FormSelect,
	FormTextarea,
	useForm,
	z,
	zodResolver,
} from "@semoss/ui/form";
import { SelectItem } from "@semoss/ui/select";
import { toast } from "@semoss/ui/toast";
import type { Topic } from "../state/collaboration.types";
import { useCollaborationSession } from "../state/collaboration-session.context";

const schema = z.object({
	name: z.string().trim().min(1, "Name is required."),
	short: z.string().trim().min(1, "Short name is required."),
	description: z.string(),
	kind: z.enum(["client", "internal", "event", "personal"]),
	accountId: z.string(),
});

/** What a topic can be about, as the Kind choices. */
const TOPIC_KINDS: {
	value: z.infer<typeof schema>["kind"];
	label: string;
}[] = [
	{ value: "internal", label: "Internal" },
	{ value: "client", label: "Client" },
	{ value: "event", label: "Event" },
	{ value: "personal", label: "Personal" },
];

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
		},
	});
	const errorId = useId();
	const accountOptions = [
		{ value: "none", label: "No account" },
		...state.accounts.map((account) => ({
			value: account.id,
			label: account.name,
		})),
	];
	return (
		<Dialog
			open
			onOpenChange={(open) => {
				if (!open) onClose();
			}}
		>
			<DialogContent
				className="max-h-dvh overflow-y-auto"
				finalFocus={() => returnFocusRef.current}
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
							toast.add({
								type: "success",
								title: "Topic saved",
								description:
									"Other conversations may fit it now.",
								actionProps: {
									children: "Find conversations",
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
					<FormSelect name="kind" label="Kind" items={TOPIC_KINDS}>
						{TOPIC_KINDS.map((kind) => (
							<SelectItem key={kind.value} value={kind.value}>
								{kind.label}
							</SelectItem>
						))}
					</FormSelect>
					<FormSelect
						name="accountId"
						label="Account"
						items={accountOptions}
					>
						{accountOptions.map((option) => (
							<SelectItem key={option.value} value={option.value}>
								{option.label}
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
