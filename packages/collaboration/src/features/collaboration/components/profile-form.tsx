import { Button } from "@semoss/ui/button";
import { Form, FormInput, useForm, z, zodResolver } from "@semoss/ui/form";
import { Small } from "@semoss/ui/typography";
import type { Profile } from "../state/collaboration.types";
import { useCollaborationSession } from "../state/collaboration-session.context";

const schema = z.object({
	role: z.string(),
	timezone: z.string().refine((value) => {
		try {
			new Intl.DateTimeFormat("en", { timeZone: value });
			return true;
		} catch {
			return false;
		}
	}, "Enter a valid time zone, such as America/New_York."),
	workingHours: z.string(),
});

/** Role, time zone, and working hours; how you write is reviewed and confirmed in StyleSettings. */
export function ProfileForm({
	profile,
	target,
}: {
	profile: Profile;
	target: "sample" | "live";
}) {
	const { dispatch } = useCollaborationSession();
	const form = useForm<z.infer<typeof schema>>({
		resolver: zodResolver(schema),
		values: {
			role: profile.role.value,
			timezone: profile.timezone,
			workingHours: profile.workingHours,
		},
		resetOptions: { keepDirtyValues: true },
	});
	return (
		<Form
			form={form}
			className="space-y-4"
			onSubmit={(values) => {
				dispatch({
					type: "profile.save",
					target,
					changes: {
						role: { value: values.role, source: "you" },
						timezone: values.timezone,
						workingHours: values.workingHours,
					},
				});
				form.reset(values, { keepDirtyValues: false });
			}}
		>
			<FormInput
				name="role"
				label="Role"
				placeholder="e.g. Engineering Lead"
			/>
			<FormInput
				name="timezone"
				label="Time zone"
				placeholder="e.g. America/New_York"
			/>
			<FormInput
				name="workingHours"
				label="Working hours"
				placeholder="e.g. 9:00 AM – 5:30 PM"
			/>
			<Button type="submit">Save profile</Button>
			{Object.keys(form.formState.dirtyFields).length > 0 && (
				<Small className="text-muted-foreground">
					Unsaved profile edits
				</Small>
			)}
		</Form>
	);
}
