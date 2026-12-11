import { useMemo, useState } from "react";
import { useTranslation } from "@semoss/i18n";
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
import { Form, FormInput, useForm, z, zodResolver } from "@semoss/ui/form";
import { Spinner } from "@semoss/ui/spinner";
import { toast } from "@semoss/ui/toast";
import { getErrorMessage } from "@semoss/utility/error";
import {
	type ResetPasswordLoginType,
	requestPasswordReset,
} from "./login-reset-password.api";

/** The reset request's rules, built with the active language's messages. */
const createResetPasswordSchema = (t: (key: string) => string) =>
	z.object({
		email: z
			.string()
			.trim()
			.min(1, t("validation.resetEmailRequired"))
			.regex(
				/^[^\s@]+@[^\s@]+\.[^\s@]+$/,
				t("validation.resetEmailInvalid"),
			),
	});

type ResetPasswordValues = z.infer<
	ReturnType<typeof createResetPasswordSchema>
>;

/** Props for {@link LoginResetPasswordDialog}. */
export interface LoginResetPasswordDialogProps {
	/** Whether the dialog is open. */
	open: boolean;
	/** Called when the dialog asks to open or close. */
	onOpenChange: (open: boolean) => void;
	/** The login whose password to reset; the backend resets each login separately. */
	loginType: ResetPasswordLoginType;
	/** What the user calls that login, such as "Active Directory". */
	loginTypeLabel: string;
}

/**
 * The "Forgot your password?" dialog of the sign in form: it asks the server to email a reset
 * link for the selected username / password login, then shows the server's answer in place,
 * since the server answers the same whether or not the email has an account.
 */
export function LoginResetPasswordDialog({
	open,
	onOpenChange,
	loginType,
	loginTypeLabel,
}: LoginResetPasswordDialogProps) {
	const { t } = useTranslation("login");
	const [sent, setSent] = useState("");
	const resetPasswordSchema = useMemo(
		() => createResetPasswordSchema(t),
		[t],
	);

	const form = useForm<ResetPasswordValues>({
		resolver: zodResolver(resetPasswordSchema),
		defaultValues: { email: "" },
	});
	const isSubmitting = form.formState.isSubmitting;
	const serverError = form.formState.errors.root?.server?.message;

	const handleOpenChange = (next: boolean) => {
		// the request cannot be cancelled, so the dialog stays until it answers
		if (!next && isSubmitting) {
			return;
		}

		if (!next) {
			form.reset();
			setSent("");
		}
		onOpenChange(next);
	};

	const handleSubmit = async (values: ResetPasswordValues) => {
		let message: string;
		try {
			// the server's own answer when it sends one
			message =
				(await requestPasswordReset(values.email, loginType)) ||
				t("messages.resetSent");
		} catch (error) {
			// a refusal without a reason of its own reads as the generic failure
			const reason =
				getErrorMessage(error, "") || t("messages.resetFailed");
			form.setError("root.server", { message: reason });
			toast.add({ type: "error", title: reason });
			return;
		}

		setSent(message);
		toast.add({ type: "success", title: message });
	};

	return (
		<Dialog open={open} onOpenChange={handleOpenChange}>
			<DialogContent>
				<Form form={form} onSubmit={handleSubmit}>
					<DialogHeader>
						<DialogTitle>{t("reset.title")}</DialogTitle>
						<DialogDescription>
							{t("reset.description", {
								loginType: loginTypeLabel,
							})}
						</DialogDescription>
					</DialogHeader>
					<FormInput
						name="email"
						label={t("fields.email")}
						type="email"
						placeholder={t("reset.emailPlaceholder")}
						autoComplete="email"
						data-testid="loginForm-input-resetEmail"
						autoFocus
					/>
					{serverError ? (
						<Alert variant="destructive">
							<AlertDescription>{serverError}</AlertDescription>
						</Alert>
					) : null}
					{sent ? (
						<Alert variant="success">
							<AlertDescription>{sent}</AlertDescription>
						</Alert>
					) : null}
					<DialogFooter>
						<Button
							type="button"
							variant="outline"
							disabled={isSubmitting}
							onClick={() => handleOpenChange(false)}
						>
							{t("common:buttons.cancel")}
						</Button>
						<Button
							type="submit"
							aria-busy={isSubmitting || undefined}
							disabled={isSubmitting}
							data-testid="loginForm-button-sendReset"
						>
							{isSubmitting && (
								<Spinner
									data-icon="inline-start"
									aria-hidden="true"
								/>
							)}
							{isSubmitting
								? t("actions.sending")
								: t("actions.sendResetLink")}
						</Button>
					</DialogFooter>
				</Form>
			</DialogContent>
		</Dialog>
	);
}
