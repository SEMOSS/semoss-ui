import {
	cleanup,
	fireEvent,
	render,
	screen,
	waitFor,
} from "@testing-library/react";
import {
	afterEach,
	beforeAll,
	beforeEach,
	describe,
	expect,
	it,
	vi,
} from "vitest";
import { I18nBuilder, playgroundResources } from "@semoss/i18n";
import { LoginForm } from "./login-form";

const mocks = vi.hoisted(() => ({
	login: vi.fn<(credentials: unknown) => Promise<boolean>>(),
	requestOTP: vi.fn<(username: string, pin: string) => Promise<boolean>>(),
	register: vi.fn<(details: unknown) => Promise<boolean>>(),
	requestPasswordReset:
		vi.fn<(email: string, type: string) => Promise<string>>(),
	nativeRegistration: false,
	providers: null as
		| { provider: string; name: string; label: string; isOauth: boolean }[]
		| null,
	toastError: vi.fn(),
	toastSuccess: vi.fn(),
}));

// the form reads the session's actions and the config's providers
vi.mock("@semoss/sdk/react", () => ({
	useSession: <T,>(
		selector: (state: {
			login: typeof mocks.login;
			requestOTP: typeof mocks.requestOTP;
			register: typeof mocks.register;
		}) => T,
	): T =>
		selector({
			login: mocks.login,
			requestOTP: mocks.requestOTP,
			register: mocks.register,
		}),
	useConfig: <T,>(
		selector: (state: {
			config: {
				availableProviders: typeof mocks.providers;
				nativeRegistration: boolean;
			} | null;
		}) => T,
	): T =>
		selector({
			config: mocks.providers
				? {
						availableProviders: mocks.providers,
						nativeRegistration: mocks.nativeRegistration,
					}
				: null,
		}),
}));

// the reset request is a REST call, checked here by what the form sends it
vi.mock("./login-reset-password.api", () => ({
	requestPasswordReset: mocks.requestPasswordReset,
}));

vi.mock("@semoss/ui/toast", async (importOriginal) => {
	const actual = await importOriginal<typeof import("@semoss/ui/toast")>();
	return {
		...actual,
		// the code under test calls `toast.add({ type, title, description })`
		toast: {
			...actual.toast,
			add: ({
				type,
				title,
				description,
			}: {
				type: "error" | "success";
				title: string;
				description?: string;
			}) =>
				(type === "error" ? mocks.toastError : mocks.toastSuccess)(
					title,
					...(description === undefined ? [] : [{ description }]),
				),
		},
	};
});

// the logos load lazily and are not under test
vi.mock("./login-provider-icon", () => ({ LoginProviderIcon: () => null }));

/** Type into the username and password fields, then press Login. */
const submitCredentials = (username: string, password: string) => {
	fireEvent.change(screen.getByTestId("loginForm-input-username"), {
		target: { value: username },
	});
	fireEvent.change(screen.getByTestId("loginForm-input-password"), {
		target: { value: password },
	});
	fireEvent.click(screen.getByTestId("loginForm-button-login"));
};

describe("LoginForm", () => {
	// the real English copy from the locale files, so the assertions read what users see
	beforeAll(
		() =>
			new I18nBuilder(playgroundResources, { lockToEnglish: true }).ready,
	);

	beforeEach(() => {
		mocks.login.mockReset();
		mocks.requestOTP.mockReset();
		mocks.register.mockReset();
		mocks.requestPasswordReset.mockReset();
		mocks.nativeRegistration = false;
		mocks.providers = [
			{ provider: "ms", name: "Microsoft", label: "MS", isOauth: true },
			{ provider: "ldap", name: "", label: "LDAP", isOauth: false },
			{
				provider: "native",
				name: "Company Login",
				label: "NATIVE",
				isOauth: false,
			},
		];
	});

	afterEach(() => {
		cleanup();
		mocks.toastError.mockReset();
		mocks.toastSuccess.mockReset();
	});

	it("offers the config's providers in order with their display names", () => {
		render(<LoginForm />);

		const tabs = screen.getAllByRole("tab").map((tab) => tab.textContent);
		expect(tabs).toEqual(["Company Login", "Active Directory"]);
		expect(screen.getByRole("button", { name: "Microsoft" })).toBeTruthy();
	});

	it("renders no providers while the config is unread", () => {
		mocks.providers = null;
		render(<LoginForm />);

		expect(screen.queryByTestId("loginForm-button-login")).toBeNull();
		expect(screen.queryAllByRole("tab")).toHaveLength(0);
	});

	it("signs in through the session with the selected provider", async () => {
		mocks.login.mockResolvedValue(true);
		render(<LoginForm />);

		submitCredentials("ada", "secret");

		await waitFor(() =>
			expect(mocks.login).toHaveBeenCalledWith({
				type: "native",
				username: "ada",
				password: "secret",
			}),
		);
		expect(screen.queryByRole("alert")).toBeNull();
	});

	it("shows the fallback error when the session stays signed out", async () => {
		mocks.login.mockResolvedValue(false);
		render(<LoginForm />);

		submitCredentials("ada", "wrong");

		expect(
			(await screen.findByRole("alert")).textContent?.includes(
				"Unable to login. Check your credentials and try again.",
			),
		).toBe(true);
	});

	it("shows the backend's message when the sign in is refused", async () => {
		mocks.login.mockRejectedValue(new Error("Invalid password"));
		render(<LoginForm />);

		submitCredentials("ada", "wrong");

		expect(
			(await screen.findByRole("alert")).textContent?.includes(
				"Invalid password",
			),
		).toBe(true);
	});

	it("asks for the otp, then signs in with it", async () => {
		mocks.providers = [
			{ provider: "linotp", name: "", label: "LINOTP", isOauth: false },
		];
		mocks.requestOTP.mockResolvedValue(true);
		mocks.login.mockResolvedValue(true);
		render(<LoginForm />);

		submitCredentials("ada", "1234");

		const otp = await screen.findByTestId("loginForm-input-otp");
		expect(mocks.requestOTP).toHaveBeenCalledWith("ada", "1234");
		fireEvent.change(otp, { target: { value: "987654" } });
		fireEvent.click(screen.getByTestId("loginForm-button-login"));

		await waitFor(() =>
			expect(mocks.login).toHaveBeenCalledWith({
				type: "linotp",
				otp: "987654",
			}),
		);
	});

	it("only reports an OAuth sign in once the session is signed in", async () => {
		mocks.login.mockResolvedValueOnce(false).mockResolvedValueOnce(true);
		render(<LoginForm />);
		const microsoft = screen.getByRole("button", { name: "Microsoft" });

		fireEvent.click(microsoft);
		await waitFor(() =>
			expect(mocks.login).toHaveBeenCalledWith({
				type: "oauth",
				provider: "ms",
			}),
		);
		await waitFor(() =>
			expect(
				screen
					.getByRole("button", { name: "Microsoft" })
					.hasAttribute("disabled"),
			).toBe(false),
		);
		expect(mocks.toastSuccess).not.toHaveBeenCalled();

		fireEvent.click(screen.getByRole("button", { name: "Microsoft" }));
		await waitFor(() =>
			expect(mocks.toastSuccess).toHaveBeenCalledWith(
				"Successfully logged in",
			),
		);
	});

	it.each([
		{ name: "the page it is given", returnUrl: "#/app" },
		{ name: "its own page when given none", returnUrl: undefined },
	])("signs in with SAML, coming back to $name", async ({ returnUrl }) => {
		mocks.providers = [
			{ provider: "saml", name: "SAML", label: "SAML", isOauth: false },
		];
		mocks.login.mockResolvedValue(false);
		render(<LoginForm returnUrl={returnUrl} />);

		fireEvent.click(screen.getByRole("button", { name: "SAML" }));

		await waitFor(() =>
			expect(mocks.login).toHaveBeenCalledWith({
				type: "saml",
				returnUrl: returnUrl,
			}),
		);
		expect(mocks.toastSuccess).not.toHaveBeenCalled();
		expect(screen.queryByRole("alert")).toBeNull();
	});

	it("shows a refused OAuth sign in", async () => {
		mocks.login.mockRejectedValue(new Error("Popup blocked"));
		render(<LoginForm />);

		fireEvent.click(screen.getByRole("button", { name: "Microsoft" }));

		await waitFor(() =>
			expect(mocks.toastError).toHaveBeenCalledWith("Popup blocked"),
		);
		expect(mocks.toastSuccess).not.toHaveBeenCalled();
	});
	it("tells the user to change their password when LinOTP sends no code", async () => {
		mocks.providers = [
			{ provider: "linotp", name: "", label: "LINOTP", isOauth: false },
		];
		mocks.requestOTP.mockResolvedValue(false);
		render(<LoginForm />);

		submitCredentials("ada", "1234");

		expect(
			(await screen.findByRole("alert")).textContent?.includes(
				"Your password must be changed before you can sign in.",
			),
		).toBe(true);
		expect(screen.queryByTestId("loginForm-input-otp")).toBeNull();
	});

	it("shows and hides the password", () => {
		render(<LoginForm />);
		const password = screen.getByTestId("loginForm-input-password");

		expect(password.getAttribute("type")).toBe("password");
		fireEvent.click(screen.getByRole("button", { name: "Show password" }));
		expect(password.getAttribute("type")).toBe("text");
		fireEvent.click(screen.getByRole("button", { name: "Hide password" }));
		expect(password.getAttribute("type")).toBe("password");
	});

	describe("password reset", () => {
		/** Open the reset dialog for the selected login and type an email. */
		const requestReset = async (email: string) => {
			fireEvent.click(
				screen.getByTestId("loginForm-button-forgotPassword"),
			);
			const input = await screen.findByTestId(
				"loginForm-input-resetEmail",
			);
			fireEvent.change(input, { target: { value: email } });
			fireEvent.click(screen.getByTestId("loginForm-button-sendReset"));
		};

		it("requests a reset for the selected login and shows the server's answer", async () => {
			mocks.requestPasswordReset.mockResolvedValue("Check your inbox.");
			render(<LoginForm />);

			fireEvent.click(screen.getByTestId("loginForm-tab-ldap"));
			await requestReset("ada@example.com");

			await waitFor(() =>
				expect(mocks.requestPasswordReset).toHaveBeenCalledWith(
					"ada@example.com",
					"ldap",
				),
			);
			expect(await screen.findByText("Check your inbox.")).toBeTruthy();
			expect(mocks.toastSuccess).toHaveBeenCalledWith(
				"Check your inbox.",
			);
		});

		it("names the selected login in the dialog", async () => {
			render(<LoginForm />);

			fireEvent.click(
				screen.getByTestId("loginForm-button-forgotPassword"),
			);

			expect(
				await screen.findByText(
					"Enter the email associated with your Company Login login.",
				),
			).toBeTruthy();
		});

		it("rejects an invalid email without calling the server", async () => {
			render(<LoginForm />);

			// passes the browser's own email check, so the schema has to catch it
			await requestReset("ada@example");

			expect(
				await screen.findByText("Please enter a valid email address."),
			).toBeTruthy();
			expect(mocks.requestPasswordReset).not.toHaveBeenCalled();
		});

		it("shows a refused request and lets the user retry", async () => {
			mocks.requestPasswordReset
				.mockRejectedValueOnce(new Error("Mail server down"))
				.mockResolvedValueOnce("Sent.");
			render(<LoginForm />);

			await requestReset("ada@example.com");

			expect(await screen.findByText("Mail server down")).toBeTruthy();
			expect(mocks.toastError).toHaveBeenCalledWith("Mail server down");

			fireEvent.click(screen.getByTestId("loginForm-button-sendReset"));
			expect(await screen.findByText("Sent.")).toBeTruthy();
			expect(mocks.requestPasswordReset).toHaveBeenCalledTimes(2);
		});
	});

	describe("registration", () => {
		/** Fill every required sign up field, with a matching valid password. */
		const fillRegistration = (
			password = "Secret!1",
			confirm = password,
		) => {
			const values: Record<string, string> = {
				registerFirstName: "Ada",
				registerLastName: "Lovelace",
				registerUsername: "ada",
				registerEmail: "ada@example.com",
				registerPhone: "5551234567",
				registerExtension: "12",
				registerCountryCode: "1",
				registerPassword: password,
				registerPasswordConfirmation: confirm,
			};
			for (const [id, value] of Object.entries(values)) {
				fireEvent.change(screen.getByTestId(`loginForm-input-${id}`), {
					target: { value: value },
				});
			}
		};

		it("is only offered when the config turns on native registration", () => {
			render(<LoginForm />);
			expect(
				screen.queryByTestId("loginForm-button-registerNow"),
			).toBeNull();
			cleanup();

			mocks.nativeRegistration = true;
			render(<LoginForm />);
			expect(
				screen.getByTestId("loginForm-button-registerNow"),
			).toBeTruthy();
		});

		it("creates the account, then returns to sign in with a success message", async () => {
			mocks.nativeRegistration = true;
			mocks.register.mockResolvedValue(true);
			render(<LoginForm />);

			fireEvent.click(screen.getByTestId("loginForm-button-registerNow"));
			fillRegistration();
			fireEvent.click(screen.getByTestId("loginForm-button-register"));

			await waitFor(() =>
				expect(mocks.register).toHaveBeenCalledWith({
					name: "Ada Lovelace",
					username: "ada",
					email: "ada@example.com",
					password: "Secret!1",
					phone: "5551234567",
					phoneextension: "12",
					countrycode: "1",
				}),
			);
			expect(
				await screen.findByText(
					"Account registration successful. Log in below.",
				),
			).toBeTruthy();
			expect(screen.getByTestId("loginForm-button-login")).toBeTruthy();
		});

		it("checks the password rules and the confirmation before registering", async () => {
			mocks.nativeRegistration = true;
			render(<LoginForm />);

			fireEvent.click(screen.getByTestId("loginForm-button-registerNow"));
			fillRegistration("secret!1", "Secret!2");
			fireEvent.click(screen.getByTestId("loginForm-button-register"));

			expect(
				await screen.findByText("At least one uppercase letter"),
			).toBeTruthy();
			expect(screen.getByText("Passwords do not match")).toBeTruthy();
			expect(mocks.register).not.toHaveBeenCalled();
		});

		it("keeps the details and shows the backend's message when it refuses", async () => {
			mocks.nativeRegistration = true;
			mocks.register.mockRejectedValue(new Error("Username taken"));
			render(<LoginForm />);

			fireEvent.click(screen.getByTestId("loginForm-button-registerNow"));
			fillRegistration();
			fireEvent.click(screen.getByTestId("loginForm-button-register"));

			expect(await screen.findByText("Username taken")).toBeTruthy();
			expect(
				(
					screen.getByTestId(
						"loginForm-input-registerUsername",
					) as HTMLInputElement
				).value,
			).toBe("ada");
		});

		it("goes back to sign in", () => {
			mocks.nativeRegistration = true;
			render(<LoginForm />);

			fireEvent.click(screen.getByTestId("loginForm-button-registerNow"));
			fireEvent.click(screen.getByTestId("loginForm-button-backToLogin"));

			expect(screen.getByTestId("loginForm-button-login")).toBeTruthy();
		});
	});
});
