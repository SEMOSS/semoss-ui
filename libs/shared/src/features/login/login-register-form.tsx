import { useMemo } from "react";
import { useTranslation } from "@semoss/i18n";
import { useSession } from "@semoss/sdk/react";
import { Alert, AlertDescription } from "@semoss/ui/alert";
import { Button } from "@semoss/ui/button";
import { Form, FormInput, useForm, z, zodResolver } from "@semoss/ui/form";
import { Spinner } from "@semoss/ui/spinner";
import { getErrorMessage } from "@semoss/utility/error";

/** Translates a `login` namespace key; the hook's `t` scoped to that namespace. */
type TranslateLogin = (key: string) => string;

/**
 * The sign up rules, built with the active language's messages. The password rules mirror what
 * the backend enforces on a native account.
 */
const createRegisterSchema = (t: TranslateLogin) =>
	z
		.object({
			firstName: z
				.string()
				.trim()
				.min(1, t("validation.firstNameRequired")),
			lastName: z
				.string()
				.trim()
				.min(1, t("validation.lastNameRequired")),
			username: z
				.string()
				.trim()
				.min(1, t("validation.usernameRequired")),
			email: z
				.string()
				.trim()
				.min(1, t("validation.emailRequired"))
				.regex(
					/^[^\s@]+@[^\s@]+\.[^\s@]+$/,
					t("validation.emailInvalid"),
				),
			phone: z
				.string()
				.trim()
				.refine(
					(value) => value === "" || /^\d{10}$/.test(value),
					t("validation.phoneInvalid"),
				),
			extension: z.string().trim(),
			countryCode: z.string().trim(),
			password: z
				.string()
				.min(1, t("validation.passwordRequired"))
				.min(8, t("validation.passwordMinLength"))
				.regex(/[A-Z]/, t("validation.passwordUppercase"))
				.regex(/[a-z]/, t("validation.passwordLowercase"))
				.regex(/[!@#$%^&*]/, t("validation.passwordSpecial")),
			passwordConfirmation: z
				.string()
				.min(1, t("validation.passwordConfirmationRequired")),
		})
		.refine((values) => values.password === values.passwordConfirmation, {
			message: t("validation.passwordsMismatch"),
			path: ["passwordConfirmation"],
		});

type RegisterValues = z.infer<ReturnType<typeof createRegisterSchema>>;

const EMPTY_REGISTRATION: RegisterValues = {
	firstName: "",
	lastName: "",
	username: "",
	email: "",
	phone: "",
	extension: "",
	countryCode: "",
	password: "",
	passwordConfirmation: "",
};

/** Props for {@link LoginRegisterForm}. */
export interface LoginRegisterFormProps {
	/** Called once the account exists; the person still has to sign in. */
	onRegistered: () => void;
	/** Called when the person goes back to signing in. */
	onCancel: () => void;
}

/**
 * The native account sign up of the sign in form, offered when the server's config turns on
 * `nativeRegistration`. It creates the account through the SDK's `Session.register`, which does
 * not sign the person in.
 */
export function LoginRegisterForm({
	onRegistered,
	onCancel,
}: LoginRegisterFormProps) {
	const { t } = useTranslation("login");
	const register = useSession((state) => state.register);
	const registerSchema = useMemo(() => createRegisterSchema(t), [t]);

	const form = useForm<RegisterValues>({
		resolver: zodResolver(registerSchema),
		defaultValues: EMPTY_REGISTRATION,
	});
	const isSubmitting = form.formState.isSubmitting;
	const serverError = form.formState.errors.root?.server?.message;

	const handleSubmit = async (values: RegisterValues) => {
		let created: boolean;
		try {
			created = await register({
				name: `${values.firstName} ${values.lastName}`,
				username: values.username,
				email: values.email,
				password: values.password,
				phone: values.phone,
				phoneextension: values.extension,
				countrycode: values.countryCode,
			});
		} catch (error) {
			form.setError("root.server", {
				message: getErrorMessage(error, t("messages.registerFailed")),
			});
			return;
		}

		if (!created) {
			form.setError("root.server", {
				message: t("messages.registerFailed"),
			});
			return;
		}

		form.reset(EMPTY_REGISTRATION);
		onRegistered();
	};

	return (
		<Form form={form} onSubmit={handleSubmit}>
			<div className="flex flex-col items-center gap-1 text-center">
				<h1 className="text-2xl font-semibold">
					{t("register.title")}
				</h1>
				<p className="text-muted-foreground text-sm text-balance">
					{t("register.description")}
				</p>
			</div>
			<div className="grid grid-cols-1 gap-3.5 sm:grid-cols-2">
				<FormInput
					name="firstName"
					label={t("fields.firstName")}
					autoComplete="given-name"
					data-testid="loginForm-input-registerFirstName"
				/>
				<FormInput
					name="lastName"
					label={t("fields.lastName")}
					autoComplete="family-name"
					data-testid="loginForm-input-registerLastName"
				/>
			</div>
			<FormInput
				name="username"
				label={t("fields.username")}
				autoComplete="username"
				data-testid="loginForm-input-registerUsername"
			/>
			<FormInput
				name="email"
				label={t("fields.email")}
				type="email"
				autoComplete="email"
				data-testid="loginForm-input-registerEmail"
			/>
			<FormInput
				name="phone"
				label={t("fields.phone")}
				type="tel"
				autoComplete="tel-national"
				data-testid="loginForm-input-registerPhone"
			/>
			<div className="grid grid-cols-2 gap-3.5">
				<FormInput
					name="extension"
					label={t("fields.extension")}
					autoComplete="tel-extension"
					data-testid="loginForm-input-registerExtension"
				/>
				<FormInput
					name="countryCode"
					label={t("fields.countryCode")}
					autoComplete="tel-country-code"
					data-testid="loginForm-input-registerCountryCode"
				/>
			</div>
			<FormInput
				name="password"
				label={t("fields.password")}
				type="password"
				autoComplete="new-password"
				description={t("register.passwordRules")}
				data-testid="loginForm-input-registerPassword"
			/>
			<FormInput
				name="passwordConfirmation"
				label={t("fields.passwordConfirmation")}
				type="password"
				autoComplete="new-password"
				data-testid="loginForm-input-registerPasswordConfirmation"
			/>
			{serverError ? (
				<Alert variant="destructive">
					<AlertDescription>{serverError}</AlertDescription>
				</Alert>
			) : null}
			<Button
				type="submit"
				aria-busy={isSubmitting || undefined}
				disabled={isSubmitting}
				data-testid="loginForm-button-register"
			>
				{isSubmitting && (
					<Spinner data-icon="inline-start" aria-hidden="true" />
				)}
				{t("actions.register")}
			</Button>
			<p className="text-muted-foreground flex items-center justify-center gap-1 text-sm">
				{t("prompts.haveAccount")}
				<Button
					type="button"
					variant="link"
					className="h-auto p-0"
					disabled={isSubmitting}
					onClick={onCancel}
					data-testid="loginForm-button-backToLogin"
				>
					{t("actions.logIn")}
				</Button>
			</p>
		</Form>
	);
}
