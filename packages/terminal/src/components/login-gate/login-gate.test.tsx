import { act } from "react";
import { createRoot, type Root } from "react-dom/client";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { LoginGate } from "./login-gate";

type Status = "INITIALIZING" | "UNAUTHENTICATED" | "AUTHENTICATED" | "ERROR";

const mocks = vi.hoisted(() => ({ status: "INITIALIZING" as Status }));

// the gate reads only the session's status
vi.mock("@semoss/sdk/react", () => ({
	useSession: <T,>(selector: (state: { status: Status }) => T) =>
		selector({ status: mocks.status }),
}));

// the form has its own tests in @semoss/shared
vi.mock("@semoss/shared", () => ({
	LoginForm: () => <p>Login form</p>,
}));

describe("LoginGate", () => {
	let container: HTMLDivElement;
	let root: Root;

	beforeEach(() => {
		vi.stubGlobal("IS_REACT_ACT_ENVIRONMENT", true);
		container = document.createElement("div");
		document.body.append(container);
		root = createRoot(container);
	});

	afterEach(async () => {
		await act(async () => root.unmount());
		container.remove();
		vi.unstubAllGlobals();
	});

	/** Render the gate around the app under the current session status. */
	const renderGate = async () =>
		act(async () =>
			root.render(
				<LoginGate branding={<span>Brand</span>}>
					<p>The app</p>
				</LoginGate>,
			),
		);

	it("waits while the session is read", async () => {
		mocks.status = "INITIALIZING";
		await renderGate();

		expect(container.querySelector('[role="status"]')).toBeTruthy();
		expect(container.textContent).not.toContain("The app");
		expect(container.textContent).not.toContain("Login form");
	});

	it("renders the app once the session is signed in", async () => {
		mocks.status = "AUTHENTICATED";
		await renderGate();

		expect(container.textContent).toContain("The app");
		expect(container.textContent).not.toContain("Login form");
	});

	it.each(["UNAUTHENTICATED", "ERROR"] as const)(
		"shows the form when the session is %s",
		async (status) => {
			mocks.status = status;
			await renderGate();

			expect(container.textContent).toContain("Login form");
			expect(container.textContent).toContain("Brand");
			expect(container.textContent).not.toContain("The app");
		},
	);
});
