import { CircleCheck } from "lucide-react";
import { Alert, AlertDescription } from "@semoss/ui/alert";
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
	FormPasswordInput,
	useForm,
	z,
	zodResolver,
} from "@semoss/ui/form";
import { Separator } from "@semoss/ui/separator";
import { Spinner } from "@semoss/ui/spinner";
import { toast } from "@semoss/ui/toast";
import { getErrorMessage } from "@semoss/utility/error";
import { changePassword } from "@/api/auth";

/** The rules a new password must meet, in the order the list shows them. */
const PASSWORD_RULES = [
	{ key: "length", label: "8 or more characters", test: /.{8,}/ },
	{ key: "upper", label: "At least 1 uppercase letter", test: /[A-Z]/ },
	{ key: "lower", label: "At least 1 lowercase letter", test: /[a-z]/ },
	{ key: "number", label: "At least 1 number", test: /[0-9]/ },
	{
		key: "special",
		label: "At least 1 special character",
		test: /[^A-Za-z0-9]/,
	},
] as const;

/** The form's rules; the rule list below the fields shows the same checks live. */
const schema = z
	.object({
		currentPassword: z.string().min(1, "Current password is required"),
		newPassword: z
			.string()
			.min(1, "New password is required")
			.refine(
				(value) =>
					PASSWORD_RULES.every((rule) => rule.test.test(value)),
				"New password does not meet every rule below",
			),
		confirmPassword: z.string().min(1, "Confirm the new password"),
	})
	.refine((values) => values.newPassword !== values.currentPassword, {
		path: ["newPassword"],
		message: "New password cannot be the same as the current password",
	})
	.refine((values) => values.newPassword === values.confirmPassword, {
		path: ["confirmPassword"],
		message: "The passwords do not match",
	});

type ChangePasswordValues = z.infer<typeof schema>;

interface ChangePasswordModalProps {
	/** Whether the dialog is open */
	open: boolean;
	/** Called when the dialog closes, after a change or on cancel */
	onClose: () => void;
}

/** One rule of the password, ticked once the new password meets it. */
const PasswordRuleItem = ({
	label,
	isValid,
}: {
	label: string;
	isValid: boolean;
}) => (
	<li className="text-muted-foreground flex items-center gap-2 text-sm">
		<CircleCheck
			aria-hidden="true"
			className={`size-4 shrink-0 ${isValid ? "text-success" : "text-muted-foreground"}`}
		/>
		{label}
		<span className="sr-only">{isValid ? "(met)" : "(not met)"}</span>
	</li>
);

/**
 * Changes the signed-in user's password. The dialog stays open, with the
 * entered values, when the backend refuses the change. It resets when it
 * closes, so reopening starts empty.
 */
export const ChangePasswordModal = ({
	open,
	onClose,
}: ChangePasswordModalProps) => {
	const form = useForm<ChangePasswordValues>({
		resolver: zodResolver(schema),
		defaultValues: {
			currentPassword: "",
			newPassword: "",
			confirmPassword: "",
		},
	});
	const { errors, isSubmitting } = form.formState;
	const newPassword = form.watch("newPassword");

	const rulesPassed = PASSWORD_RULES.filter((rule) =>
		rule.test.test(newPassword),
	).length;
	const strengthColor =
		rulesPassed === PASSWORD_RULES.length
			? "bg-success"
			: rulesPassed >= 3
				? "bg-warning"
				: "bg-destructive";

	const close = () => {
		form.reset();
		onClose();
	};

	const handleSubmit = async (
		values: ChangePasswordValues,
	): Promise<void> => {
		let message: string;
		try {
			message = await changePassword(
				values.currentPassword,
				values.newPassword,
			);
		} catch (e: unknown) {
			form.setError("root.server", {
				type: "server",
				message: getErrorMessage(
					e,
					"Could not change the password. Please try again.",
				),
			});
			return;
		}
		toast.add({ title: message || "Password changed", type: "success" });
		close();
	};

	return (
		<Dialog
			open={open}
			onOpenChange={(isOpen) => {
				if (!isOpen && !isSubmitting) {
					close();
				}
			}}
		>
			<DialogContent className="max-w-md">
				<Form
					form={form}
					onSubmit={handleSubmit}
					noValidate
					aria-busy={isSubmitting}
					className="flex flex-col gap-6"
				>
					<DialogHeader>
						<DialogTitle className="text-base leading-6 font-medium">
							Change Password
						</DialogTitle>
						<DialogDescription>
							Your new password must be different from previously
							used passwords.
						</DialogDescription>
					</DialogHeader>

					<div className="flex flex-col gap-4">
						<FormPasswordInput
							name="currentPassword"
							label="Current Password"
							autoComplete="current-password"
							required
						/>
						<FormPasswordInput
							name="newPassword"
							label="New Password"
							autoComplete="new-password"
							required
						/>
						<FormPasswordInput
							name="confirmPassword"
							label="Confirm New Password"
							autoComplete="new-password"
							required
						/>
					</div>

					<div className="flex flex-col gap-3">
						<div aria-hidden="true" className="flex gap-1">
							{PASSWORD_RULES.map((rule, index) => (
								<div
									key={rule.key}
									className={`h-1 flex-1 rounded-full transition-colors duration-300 ${index < rulesPassed ? strengthColor : "bg-border"}`}
								/>
							))}
						</div>
						<p className="text-sm font-medium">
							Password must contain:
						</p>
						<ul className="flex flex-col gap-2">
							{PASSWORD_RULES.map((rule) => (
								<PasswordRuleItem
									key={rule.key}
									label={rule.label}
									isValid={rule.test.test(newPassword)}
								/>
							))}
						</ul>
					</div>

					{errors.root?.server?.message ? (
						<Alert variant="destructive">
							<AlertDescription>
								{errors.root.server.message}
							</AlertDescription>
						</Alert>
					) : null}

					<Separator />
					<DialogFooter>
						<Button
							type="button"
							variant="outline"
							disabled={isSubmitting}
							onClick={close}
						>
							Cancel
						</Button>
						<Button type="submit" disabled={isSubmitting}>
							{isSubmitting ? <Spinner /> : null}
							{isSubmitting ? "Changing..." : "Change Password"}
						</Button>
					</DialogFooter>
				</Form>
			</DialogContent>
		</Dialog>
	);
};
