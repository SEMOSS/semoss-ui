import { Button } from "@semoss/ui/button";
import {
	Form,
	FormInput,
	FormSelect,
	useForm,
	z,
	zodResolver,
} from "@semoss/ui/form";
import { SelectItem } from "@semoss/ui/select";
import { H3, P, Small } from "@semoss/ui/typography";
import { isBrainEnabled } from "../state/collaboration.types";
import { useCollaborationSession } from "../state/collaboration-session.context";

const ruleSchema = z.object({
	kind: z.enum([
		"never_sender",
		"never_domain",
		"never_folder",
		"never_keyword",
	]),
	value: z.string().trim().min(1, "Enter a rule value."),
});

/** What a rule can keep out, as the Rule type choices. */
const RULE_KINDS: {
	value: z.infer<typeof ruleSchema>["kind"];
	label: string;
}[] = [
	{ value: "never_sender", label: "Sender" },
	{ value: "never_domain", label: "Domain" },
	{ value: "never_folder", label: "Folder" },
	{ value: "never_keyword", label: "Keyword" },
];

const settingsSchema = z
	.object({
		fileAt: z
			.string()
			.refine(
				(value) => Number(value) >= 60 && Number(value) <= 99,
				"Choose 60-99.",
			),
		askAt: z
			.string()
			.refine(
				(value) => Number(value) >= 10 && Number(value) <= 94,
				"Choose 10-94.",
			),
	})
	.refine((value) => Number(value.fileAt) - Number(value.askAt) >= 5, {
		path: ["askAt"],
		message:
			"Ask threshold must be at least five points below filing threshold.",
	});

/** Local future-context exclusions and sample classification preferences. */
export function RulesEditor() {
	const { state, dispatch } = useCollaborationSession();
	const brainEnabled = isBrainEnabled(state.settings);
	const ruleForm = useForm<z.infer<typeof ruleSchema>>({
		resolver: zodResolver(ruleSchema),
		defaultValues: { kind: "never_sender", value: "" },
	});
	const settingsForm = useForm<z.infer<typeof settingsSchema>>({
		resolver: zodResolver(settingsSchema),
		values: {
			fileAt: String(state.settings.fileAt),
			askAt: String(state.settings.askAt),
		},
		resetOptions: { keepDirtyValues: true },
	});
	return (
		<div className="space-y-6">
			<section className="space-y-4">
				<H3 className="text-base font-medium">
					Exclude from future context
				</H3>
				<P className="text-muted-foreground text-base">
					Rules filter selected content sent in future questions. They
					do not change your mailbox, erase saved conversations, or
					remove quoted text inside other messages.
				</P>
				{state.rules
					.filter((rule) => !rule.disabledAt)
					.map((rule) => (
						<div
							key={rule.id}
							className="flex flex-wrap items-center gap-3 border-b pb-3"
						>
							<Small className="text-base font-medium">
								{rule.kind.replace("never_", "")}
							</Small>
							<Small className="min-w-0 flex-1 text-base break-words">
								{rule.value}
							</Small>
							<Button
								variant="ghost"
								size="sm"
								className="pointer-coarse:min-h-11"
								aria-label={`Remove ${rule.kind.replace("never_", "")} rule ${rule.value}`}
								onClick={() =>
									dispatch({
										type: "rule.remove",
										ruleId: rule.id,
									})
								}
							>
								Remove
							</Button>
						</div>
					))}
				<Form
					form={ruleForm}
					className="space-y-3"
					onSubmit={(values) => {
						dispatch({
							type: "rule.add",
							rule: { ...values, isSample: false },
						});
						ruleForm.reset({ kind: values.kind, value: "" });
					}}
				>
					<FormSelect
						name="kind"
						label="Rule type"
						items={RULE_KINDS}
					>
						{RULE_KINDS.map((kind) => (
							<SelectItem key={kind.value} value={kind.value}>
								{kind.label}
							</SelectItem>
						))}
					</FormSelect>
					<FormInput name="value" label="Value (required)" required />
					<Button type="submit" variant="outline">
						Add rule
					</Button>
				</Form>
			</section>
			{brainEnabled && (
				<section className="border-border space-y-4 border-t pt-6">
					<H3 className="text-base font-medium">
						Filing preferences
					</H3>
					<P className="text-muted-foreground text-base">
						How sure the sorter must be before it files a
						conversation under a topic by itself, and before it asks
						you.
					</P>
					<Form
						form={settingsForm}
						className="space-y-3"
						onSubmit={(values) => {
							dispatch({
								type: "settings.save",
								changes: {
									fileAt: Number(values.fileAt),
									askAt: Number(values.askAt),
								},
							});
							settingsForm.reset(values, {
								keepDirtyValues: false,
							});
						}}
					>
						<FormInput
							name="fileAt"
							type="number"
							min={60}
							max={99}
							label="File automatically at (%)"
						/>
						<FormInput
							name="askAt"
							type="number"
							min={10}
							max={94}
							label="Ask from (%)"
						/>
						<Button type="submit" variant="outline">
							Save preferences
						</Button>
						{Object.keys(settingsForm.formState.dirtyFields)
							.length > 0 && (
							<Small className="text-muted-foreground text-base">
								Unsaved preferences
							</Small>
						)}
					</Form>
				</section>
			)}
		</div>
	);
}
