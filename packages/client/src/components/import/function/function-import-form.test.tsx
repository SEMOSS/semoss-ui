import {
	cleanup,
	fireEvent,
	render,
	screen,
	waitFor,
} from "@testing-library/react";
import {
	afterAll,
	afterEach,
	beforeAll,
	beforeEach,
	describe,
	expect,
	it,
	vi,
} from "vitest";
import { toast } from "@semoss/ui/toast";
import { FUNCTION_CONNECTIONS } from "./function-import.constants";
import { FunctionForm } from "./function-import-form";

const { runPixel, navigate } = vi.hoisted(() => ({
	runPixel: vi.fn(),
	navigate: vi.fn(),
}));

vi.mock("@semoss/sdk/react", async (importOriginal) => ({
	...(await importOriginal<typeof import("@semoss/sdk/react")>()),
	useSessionInsight: () => ({
		run: runPixel,
		upload: vi.fn(),
		insightId: "",
	}),
	useSessionPixel: (pixel: string) => ({
		status: pixel ? "SUCCESS" : "INITIAL",
		data: { exists: pixel.includes('"Taken"') },
	}),
}));
vi.mock("@/hooks/useNavigate", () => ({ useNavigate: () => navigate }));
vi.mock("@semoss/ui/toast", async (importOriginal) => ({
	...(await importOriginal<typeof import("@semoss/ui/toast")>()),
	toast: { add: vi.fn() },
}));

const scrollIntoView = HTMLElement.prototype.scrollIntoView;
const hasPointerCapture = HTMLElement.prototype.hasPointerCapture;

beforeAll(() => {
	vi.stubGlobal(
		"ResizeObserver",
		class {
			observe() {}
			unobserve() {}
			disconnect() {}
		},
	);
	HTMLElement.prototype.scrollIntoView = vi.fn();
	HTMLElement.prototype.hasPointerCapture = () => false;
});
beforeEach(() => {
	vi.clearAllMocks();
	runPixel.mockImplementation(async (pixel: string) => ({
		errors: [],
		pixelReturn: [
			{
				operationType: ["SUCCESS"],
				output: pixel.startsWith("CreateFunctionEngine")
					? { engine_id: "new-function" }
					: { exists: false },
			},
		],
	}));
});
afterEach(cleanup);
afterAll(() => {
	vi.unstubAllGlobals();
	HTMLElement.prototype.scrollIntoView = scrollIntoView;
	HTMLElement.prototype.hasPointerCapture = hasPointerCapture;
});

/** Opens the form of the OAuth REST function type. */
const renderOauthRestForm = () => {
	const connection = FUNCTION_CONNECTIONS.Functions.find(
		({ name }) => name === "OAuth REST",
	);
	render(
		<FunctionForm
			title="OAuth REST"
			description=""
			fields={connection?.fields}
			advanced={undefined}
			categoryDescription={FUNCTION_CONNECTIONS.description}
		/>,
	);
};

/**
 * The input of a setting.
 *
 * @param key - The setting's key.
 */
const inputOf = (key: string) =>
	screen.getByTestId(`function-form-input-${key}`);

/**
 * The field around a setting's input, which carries the hidden class while the
 * setting does not apply.
 *
 * @param key - The setting's key.
 */
const fieldOf = (key: string) => inputOf(key).closest('[data-slot="field"]');

/**
 * Types into a setting.
 *
 * @param key - The setting's key.
 * @param value - The text to enter.
 */
const fill = (key: string, value: string) =>
	fireEvent.change(inputOf(key), { target: { value } });

/**
 * Picks an option of a setting with a list of choices.
 *
 * @param key - The setting's key.
 * @param value - The option's value.
 */
const choose = async (key: string, value: string) => {
	const trigger = inputOf(key);
	trigger.focus();
	fireEvent.keyDown(trigger, { key: "ArrowDown" });
	fireEvent.keyDown(
		await screen.findByTestId(`function-form-option-${key}-${value}`),
		{ key: "Enter" },
	);
};

/** Fills in what every OAuth REST function needs. */
const fillRequired = () => {
	fill("CATALOG_NAME", "Orders");
	fill("URL", "https://api.example.com/orders");
	fill("OAUTH_ENDPOINT", "https://login.example.com/token");
	fill("OAUTH_CLIENT", "test-client");
	fill("OAUTH_SECRET", "test-only-secret");
	fill("FUNCTION_NAME", "find_orders");
	fill("FUNCTION_DESCRIPTION", "Finds orders");
};

/** Submits the form and reads the settings it sent. */
const submit = async (): Promise<Record<string, unknown>> => {
	const connect = screen.getByTestId("function-form-submit");
	await waitFor(() => expect(connect).toBeEnabled());
	fireEvent.click(connect);
	await waitFor(() =>
		expect(navigate).toHaveBeenCalledWith("/function/new-function"),
	);
	const createCall = runPixel.mock.calls.find(([pixel]) =>
		pixel.startsWith("CreateFunctionEngine"),
	);
	const details = createCall?.[0].match(/functionDetails=\[(.*)\]\);$/)?.[1];
	expect(details).toBeDefined();
	return JSON.parse(details ?? "{}");
};

describe("OAuth REST function form", () => {
	it("submits despite a taken-name warning and surfaces a backend rejection", async () => {
		const rejection = "The backend rejected the duplicate name";
		runPixel.mockResolvedValueOnce({
			errors: [],
			pixelReturn: [{ operationType: ["ERROR"], output: rejection }],
		});
		renderOauthRestForm();
		fillRequired();
		const connect = screen.getByTestId("function-form-submit");
		await waitFor(() => expect(connect).toBeEnabled());

		fill("CATALOG_NAME", "Taken");
		expect(
			await screen.findByText(
				/resourceName\.taken|Name is already taken/,
			),
		).toBeVisible();
		expect(connect).toBeEnabled();
		fireEvent.click(connect);
		await waitFor(() =>
			expect(toast.add).toHaveBeenCalledWith({
				type: "error",
				title: rejection,
			}),
		);
		expect(runPixel).toHaveBeenCalledWith(
			expect.stringContaining(
				'CreateFunctionEngine(catalogName=["Taken"]',
			),
		);
		expect(navigate).not.toHaveBeenCalled();

		fill("CATALOG_NAME", "Other");
		expect(
			screen.queryByText(/resourceName\.taken|Name is already taken/),
		).not.toBeInTheDocument();
	});

	it("signs in as the application unless told otherwise", async () => {
		renderOauthRestForm();
		fillRequired();

		expect(fieldOf("OAUTH_USERNAME")).toHaveClass("hidden");
		expect(fieldOf("OAUTH_PASSWORD")).toHaveClass("hidden");
		expect(await submit()).toMatchObject({
			FUNCTION_TYPE: "OAUTH_REST",
			URL: "https://api.example.com/orders",
			HTTP_METHOD: "POST",
			CONTENT_TYPE: "json",
			OAUTH_ENDPOINT: "https://login.example.com/token",
			OAUTH_GRANT_TYPE: "client_credentials",
			OAUTH_CLIENT: "test-client",
			OAUTH_SECRET: "test-only-secret",
			OAUTH_CLIENT_AUTH: "client_secret_post",
			OAUTH_USERNAME: "",
			OAUTH_PASSWORD: "",
		});
	});

	it("asks for an account only with the password grant, and needs it then", async () => {
		renderOauthRestForm();
		fillRequired();
		const connect = screen.getByTestId("function-form-submit");
		await waitFor(() => expect(connect).toBeEnabled());

		await choose("OAUTH_GRANT_TYPE", "password");

		await waitFor(() =>
			expect(fieldOf("OAUTH_PASSWORD")).not.toHaveClass("hidden"),
		);
		expect(fieldOf("OAUTH_USERNAME")).not.toHaveClass("hidden");
		await waitFor(() => expect(connect).toBeDisabled());

		fill("OAUTH_USERNAME", "test-user");
		fill("OAUTH_PASSWORD", "test-only-password");

		expect(await submit()).toMatchObject({
			OAUTH_GRANT_TYPE: "password",
			OAUTH_USERNAME: "test-user",
			OAUTH_PASSWORD: "test-only-password",
		});
	});

	it("clears the account when the password grant is no longer chosen", async () => {
		renderOauthRestForm();
		fillRequired();
		await choose("OAUTH_GRANT_TYPE", "password");
		fill("OAUTH_USERNAME", "test-user");
		fill("OAUTH_PASSWORD", "test-only-password");

		await choose("OAUTH_GRANT_TYPE", "client_credentials");

		await waitFor(() =>
			expect(fieldOf("OAUTH_PASSWORD")).toHaveClass("hidden"),
		);
		expect(await submit()).toMatchObject({
			OAUTH_GRANT_TYPE: "client_credentials",
			OAUTH_USERNAME: "",
			OAUTH_PASSWORD: "",
		});
	});

	it("asks for the body type only when the method sends a body", async () => {
		renderOauthRestForm();
		expect(fieldOf("CONTENT_TYPE")).not.toHaveClass("hidden");

		await choose("HTTP_METHOD", "GET");

		await waitFor(() =>
			expect(fieldOf("CONTENT_TYPE")).toHaveClass("hidden"),
		);
	});
});
