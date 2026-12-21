import { cleanup, render, screen, waitFor } from "@testing-library/react";
import { afterEach, describe, expect, it, vi } from "vitest";
import { costViewUrl, loadCostPlugin } from "./cost-plugin";
import { UsageCost } from "./usage-cost";

afterEach(() => {
	cleanup();
	vi.unstubAllGlobals();
	vi.restoreAllMocks();
});

function configuration(value: unknown, status = 200) {
	const fetchMock = vi
		.fn()
		.mockResolvedValue(new Response(JSON.stringify(value), { status }));
	vi.stubGlobal("fetch", fetchMock);
	return fetchMock;
}

describe("cost plugin configuration", () => {
	it.each([false, "false", " FALSE "])("%j turns it off", async (enabled) => {
		configuration({ enabled });
		await expect(loadCostPlugin()).resolves.toBeNull();
	});

	it.each([true, "true", " True "])("%j turns it on", async (enabled) => {
		configuration({ enabled, url: "https://costs.example.test" });
		await expect(loadCostPlugin()).resolves.toBe(
			"https://costs.example.test/",
		);
	});

	it("allows loopback http for local development and nothing else over http", async () => {
		configuration({ enabled: true, url: "http://127.0.0.1:8771" });
		await expect(loadCostPlugin()).resolves.toBe("http://127.0.0.1:8771/");
		configuration({ enabled: true, url: "http://[::1]:8771" });
		await expect(loadCostPlugin()).resolves.toBe("http://[::1]:8771/");
		configuration({ enabled: true, url: "http://costs.example.test" });
		await expect(loadCostPlugin()).rejects.toThrow(/HTTPS origin/);
		configuration({ enabled: true, url: "http://localhost:8771" });
		await expect(loadCostPlugin()).rejects.toThrow(/HTTPS origin/);
	});

	it.each([
		"https://user:secret@costs.example.test",
		"https://costs.example.test/app",
		"https://costs.example.test/?x=1",
		"https://costs.example.test/#top",
	])("refuses %s", async (url) => {
		configuration({ enabled: true, url });
		await expect(loadCostPlugin()).rejects.toThrow(/HTTPS origin/);
	});

	it("explains each way the file can be wrong", async () => {
		configuration({ enabled: "maybe" });
		await expect(loadCostPlugin()).rejects.toThrow(/true or false/);
		configuration({});
		await expect(loadCostPlugin()).rejects.toThrow(/enabled flag/);
		configuration(null);
		await expect(loadCostPlugin()).rejects.toThrow(/enabled flag/);
		configuration({ enabled: true });
		await expect(loadCostPlugin()).rejects.toThrow(/service URL/);
		configuration({ enabled: true, url: "not a url" });
		await expect(loadCostPlugin()).rejects.toThrow(/not a valid URL/);
		configuration({}, 404);
		await expect(loadCostPlugin()).rejects.toThrow(/HTTP 404/);
	});

	it("builds the page address from the origin", () => {
		expect(costViewUrl("https://costs.example.test/")).toBe(
			"https://costs.example.test/embed/applications",
		);
	});
});

describe("the Cost tab content", () => {
	it("frames the plugin's usage-by-application page", async () => {
		const fetchMock = configuration({
			enabled: true,
			url: "https://costs.example.test",
		});
		render(<UsageCost />);
		const frame = await screen.findByTitle("Cost by application and user");
		expect(frame).toHaveAttribute(
			"src",
			"https://costs.example.test/embed/applications",
		);
		expect(frame).toHaveAttribute("referrerpolicy", "no-referrer");
		const sandbox = frame.getAttribute("sandbox") ?? "";
		expect(sandbox).toContain("allow-scripts");
		expect(sandbox).toContain("allow-same-origin");
		expect(sandbox).not.toContain("allow-top-navigation");
		expect(
			screen.getByRole("link", { name: /open it in its own tab/i }),
		).toHaveAttribute(
			"href",
			"https://costs.example.test/embed/applications",
		);
		expect(fetchMock).toHaveBeenCalledWith(
			"./cost-plugin.json",
			expect.objectContaining({ cache: "no-store" }),
		);
	});

	it("says how to turn it on when it is off, without framing anything", async () => {
		configuration({ enabled: false });
		render(<UsageCost />);
		expect(
			await screen.findByText("Cost Is Not Turned On"),
		).toBeInTheDocument();
		expect(document.querySelector("iframe")).toBeNull();
	});

	it("shows a configuration problem instead of an empty frame", async () => {
		configuration({ enabled: true, url: "http://costs.example.test" });
		render(<UsageCost />);
		expect(
			await screen.findByText("Cost Configuration Problem"),
		).toBeInTheDocument();
		expect(screen.getByRole("alert")).toHaveTextContent(/HTTPS origin/);
		expect(document.querySelector("iframe")).toBeNull();
	});

	it("shows a loading state first and does not update after unmounting", async () => {
		let finish: (value: Response) => void = () => {};
		vi.stubGlobal(
			"fetch",
			vi.fn().mockReturnValue(
				new Promise<Response>((resolve) => {
					finish = resolve;
				}),
			),
		);
		const { unmount } = render(<UsageCost />);
		expect(screen.getByText("Loading Cost...")).toBeInTheDocument();
		unmount();
		finish(new Response(JSON.stringify({ enabled: false })));
		await waitFor(() => expect(fetch).toHaveBeenCalledOnce());
	});
});
