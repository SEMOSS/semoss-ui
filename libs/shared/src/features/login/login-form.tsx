import { Eye, EyeOff } from "lucide-react";
import { useEffect, useId, useMemo, useState } from "react";
import { useTranslation } from "@semoss/i18n";
import { type getSystemConfig, useConfig, useSession } from "@semoss/sdk/react";
import { Alert, AlertDescription, AlertTitle } from "@semoss/ui/alert";
import { Button } from "@semoss/ui/button";
import {
	Field,
	FieldGroup,
	FieldLabel,
	FieldSeparator,
} from "@semoss/ui/field";
import { Input } from "@semoss/ui/input";
import {
	InputGroup,
	InputGroupAddon,
	InputGroupButton,
	InputGroupInput,
} from "@semoss/ui/input-group";
import { Spinner } from "@semoss/ui/spinner";
import { Tabs, TabsList, TabsTrigger } from "@semoss/ui/tabs";
import { toast } from "@semoss/ui/toast";
import { LoginProviderIcon } from "./login-provider-icon";
import {
	isButtonLoginProvider,
	SAML_LOGIN_PROVIDER,
} from "./login-providers.constants";
import { LoginRegisterForm } from "./login-register-form";
import { LoginResetPasswordDialog } from "./login-reset-password-dialog";

/**
 * Username / password providers, in the order they are offered to the user.
 * The rest sign in with a button, when `isButtonLoginProvider` knows how. Each name is translated under `login:providers.<provider>`.
 */
const CREDENTIAL_PROVIDERS = ["native", "ldap", "linotp"] as const;

type CredentialProvider = (typeof CREDENTIAL_PROVIDERS)[number];

type LoginProvider = Awaited<
	ReturnType<typeof getSystemConfig>
>["availableProviders"][number];

/** The providers while the config is unread, one array so the memo below holds */
const NO_PROVIDERS: LoginProvider[] = [];

/** What the sign in form needs from its page. */
export interface LoginFormProps {
	/**
	 * Where a sign in that leaves the page comes back to, relative to the page
	 * when not absolute. Defaults to the page's own address.
	 */
	returnUrl?: string;
}

/**
 * The shared sign in form: the username / password providers and a button for
 * each OAuth or SAML provider the server's config turns on, a password reset
 * link for the username / password logins, and native sign up when the config turns on
 * `nativeRegistration`. It signs in through the SDK's `Session`, so the host
 * must call `Session.initialize()` at start up and gate its app on
 * `useSession((state) => state.status)`.
 */
export function LoginForm({ returnUrl }: LoginFormProps) {
	const { t } = useTranslation("login");
	const usernameId = useId();
	const passwordId = useId();
	const otpId = useId();

	const availableProviders =
		useConfig((state) => state.config?.availableProviders) ?? NO_PROVIDERS;
	const nativeRegistration = useConfig(
		(state) => state.config?.nativeRegistration ?? false,
	);
	const login = useSession((state) => state.login);
	const requestOTP = useSession((state) => state.requestOTP);

	const [username, setUsername] = useState("");
	const [password, setPassword] = useState("");
	const [otp, setOtp] = useState("");

	// linotp verifies the pin first and then challenges for the otp
	const [showOTPField, setShowOTPField] = useState(false);

	const [error, setError] = useState("");
	const [success, setSuccess] = useState("");
	const [showPassword, setShowPassword] = useState(false);
	const [isRegistering, setIsRegistering] = useState(false);
	const [isResetOpen, setIsResetOpen] = useState(false);
	const [loadingProvider, setLoadingProvider] = useState<string | null>(null);
	const isLoading = loadingProvider !== null;

	// the username / password providers the backend has turned on
	const credentialProviders = useMemo(() => {
		const enabled = new Set(
			availableProviders
				.filter((val) => !val.isOauth)
				.map((val) => val.provider),
		);

		return CREDENTIAL_PROVIDERS.filter((provider) =>
			enabled.has(provider),
		).map((provider) => ({
			provider: provider,
			// respect <provider>_display_name when the backend sends one
			label:
				availableProviders.find((p) => p.provider === provider)?.name ||
				t(`providers.${provider}`),
		}));
	}, [availableProviders, t]);

	const buttonProviders = availableProviders.filter(isButtonLoginProvider);
	const hasButtons = buttonProviders.length > 0;
	const hasCredentials = credentialProviders.length > 0;

	const [loginType, setLoginType] = useState<CredentialProvider | "">(
		() => credentialProviders[0]?.provider ?? "",
	);

	// default to the first available credential provider
	useEffect(() => {
		setLoginType((previous) => {
			if (
				previous &&
				credentialProviders.some((val) => val.provider === previous)
			) {
				return previous;
			}

			return credentialProviders.length > 0
				? credentialProviders[0].provider
				: "";
		});
	}, [credentialProviders]);

	/**
	 * Submit the username / password form for the selected provider
	 */
	const submitCredentials = async () => {
		if (!loginType) {
			return;
		}

		if (showOTPField) {
			if (!otp) {
				setError(t("messages.otpRequired"));
				return;
			}
		} else if (!username || !password) {
			setError(t("messages.credentialsRequired"));
			return;
		}

		setError("");
		setSuccess("");
		setLoadingProvider(loginType);

		try {
			if (loginType === "linotp") {
				// step one, verify the pin and trigger the otp challenge
				if (!showOTPField) {
					if (await requestOTP(username, password)) {
						setShowOTPField(true);
					} else {
						setError(t("messages.passwordMustChange"));
					}

					return;
				}

				// step two, confirm the otp to create the session
				if (!(await login({ type: "linotp", otp: otp }))) {
					setError(t("messages.unableToLogin"));
				}

				return;
			}

			const loggedIn =
				loginType === "ldap"
					? await login({
							type: "ldap",
							username: username,
							password: password,
						})
					: await login({
							type: "native",
							username: username,
							password: password,
						});

			if (!loggedIn) {
				setError(t("messages.unableToLogin"));
			}
		} catch (e) {
			setError((e as Error).message);
		} finally {
			setLoadingProvider(null);
		}
	};

	const loginTypeLabel =
		credentialProviders.find((p) => p.provider === loginType)?.label ?? "";

	if (isRegistering) {
		return (
			<LoginRegisterForm
				onRegistered={() => {
					setIsRegistering(false);
					setError("");
					setSuccess(t("messages.registered"));
				}}
				onCancel={() => setIsRegistering(false)}
			/>
		);
	}

	return (
		<>
			<form
				className="flex flex-col gap-6"
				onSubmit={(e) => {
					e.preventDefault();
					void submitCredentials();
				}}
			>
				<FieldGroup>
					<div className="flex flex-col items-center gap-1 text-center">
						<h1 className="text-2xl font-semibold">
							{t("header.title")}
						</h1>
						<p className="text-muted-foreground text-sm text-balance">
							{t("header.description")}
						</p>
					</div>
					{hasCredentials && (
						<>
							{credentialProviders.length > 1 &&
								!showOTPField && (
									<Tabs
										value={loginType}
										onValueChange={(value) => {
											setLoginType(
												value as CredentialProvider,
											);
											setError("");
											setSuccess("");
										}}
									>
										<TabsList className="w-full">
											{credentialProviders.map((p) => (
												<TabsTrigger
													key={p.provider}
													value={p.provider}
													disabled={isLoading}
													data-testid={`loginForm-tab-${p.provider}`}
												>
													{p.label}
												</TabsTrigger>
											))}
										</TabsList>
									</Tabs>
								)}
							{showOTPField ? (
								<Field>
									<FieldLabel htmlFor={otpId}>
										{t("fields.otp")}
									</FieldLabel>
									<Input
										id={otpId}
										type="text"
										placeholder={t("fields.otp")}
										value={otp}
										onChange={(e) => setOtp(e.target.value)}
										disabled={isLoading}
										data-testid="loginForm-input-otp"
										required
									/>
								</Field>
							) : (
								<>
									<Field>
										<FieldLabel htmlFor={usernameId}>
											{t("fields.username")}
										</FieldLabel>
										<Input
											id={usernameId}
											type="text"
											placeholder={t("fields.username")}
											value={username}
											onChange={(e) =>
												setUsername(e.target.value)
											}
											disabled={isLoading}
											data-testid="loginForm-input-username"
											required
										/>
									</Field>
									<Field>
										<FieldLabel htmlFor={passwordId}>
											{loginType === "linotp"
												? t("fields.pin")
												: t("fields.password")}
										</FieldLabel>
										<InputGroup>
											<InputGroupInput
												id={passwordId}
												value={password}
												placeholder={
													loginType === "linotp"
														? t("fields.pin")
														: t("fields.password")
												}
												onChange={(e) =>
													setPassword(e.target.value)
												}
												type={
													showPassword
														? "text"
														: "password"
												}
												autoComplete="current-password"
												disabled={isLoading}
												data-testid="loginForm-input-password"
												required
											/>
											<InputGroupAddon align="inline-end">
												<InputGroupButton
													size="icon-xs"
													aria-label={
														showPassword
															? t(
																	"actions.hidePassword",
																)
															: t(
																	"actions.showPassword",
																)
													}
													aria-pressed={showPassword}
													onClick={() =>
														setShowPassword(
															(shown) => !shown,
														)
													}
													data-testid="loginForm-button-showPassword"
												>
													{showPassword ? (
														<EyeOff aria-hidden />
													) : (
														<Eye aria-hidden />
													)}
												</InputGroupButton>
											</InputGroupAddon>
										</InputGroup>
									</Field>
									<div className="-mt-3 flex justify-end">
										<Button
											type="button"
											variant="link"
											className="h-auto p-0 text-sm"
											disabled={isLoading}
											onClick={() => setIsResetOpen(true)}
											data-testid="loginForm-button-forgotPassword"
										>
											{t("actions.forgotPassword")}
										</Button>
									</div>
								</>
							)}
							<Field>
								<Button
									type="submit"
									disabled={isLoading}
									data-testid="loginForm-button-login"
								>
									{loadingProvider === loginType && (
										<Spinner className="size-4" />
									)}
									{showOTPField
										? t("common:buttons.confirm")
										: t("actions.login")}
								</Button>
							</Field>
							{nativeRegistration && !showOTPField && (
								<p className="text-muted-foreground flex items-center justify-center gap-1 text-sm">
									{t("prompts.noAccount")}
									<Button
										type="button"
										variant="link"
										className="h-auto p-0"
										disabled={isLoading}
										onClick={() => {
											setIsRegistering(true);
											setError("");
											setSuccess("");
										}}
										data-testid="loginForm-button-registerNow"
									>
										{t("actions.registerNow")}
									</Button>
								</p>
							)}
						</>
					)}
					{hasCredentials && hasButtons && !showOTPField && (
						<FieldSeparator>{t("separator")}</FieldSeparator>
					)}

					{!showOTPField &&
						buttonProviders.map((p) => {
							return (
								<Field key={p.provider}>
									<Button
										key={p.provider}
										type="button"
										variant="outline"
										disabled={isLoading}
										onClick={async () => {
											setLoadingProvider(p.provider);

											await login(
												p.provider ===
													SAML_LOGIN_PROVIDER
													? {
															type: "saml",
															returnUrl:
																returnUrl,
														}
													: {
															type: "oauth",
															provider:
																p.provider,
														},
											)
												.then((isLoggedIn) => {
													setLoadingProvider(null);

													// false: the backend kept no session to sign in to, or
													// the page is leaving to sign in
													if (isLoggedIn) {
														toast.add({
															type: "success",
															title: t(
																"messages.loggedIn",
															),
														});
													}
												})
												.catch((e) => {
													setLoadingProvider(null);

													setError(e.message);

													toast.add({
														type: "error",
														title: e.message,
													});
												});
										}}
										className="w-full gap-2"
									>
										{loadingProvider === p.provider ? (
											<Spinner className="size-4" />
										) : (
											<LoginProviderIcon
												provider={p.provider}
												className="h-4 w-4 shrink-0 object-contain"
											/>
										)}
										{p.name}
									</Button>
								</Field>
							);
						})}
				</FieldGroup>
				{error && (
					<Alert variant="destructive">
						<AlertTitle>{t("messages.errorTitle")}</AlertTitle>
						<AlertDescription>{error}</AlertDescription>
					</Alert>
				)}
				{success && (
					<Alert variant="success">
						<AlertDescription>{success}</AlertDescription>
					</Alert>
				)}
			</form>
			{/* a sibling, not a child: a submit inside the portaled dialog bubbles through React to the form */}
			{loginType ? (
				<LoginResetPasswordDialog
					open={isResetOpen}
					onOpenChange={setIsResetOpen}
					loginType={loginType}
					loginTypeLabel={loginTypeLabel}
				/>
			) : null}
		</>
	);
}
