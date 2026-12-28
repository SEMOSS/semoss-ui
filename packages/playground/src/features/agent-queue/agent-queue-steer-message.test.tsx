import { render, screen } from "@testing-library/react";
import { expect, test, vi } from "vitest";
import { AgentQueueSteerMessage } from "./agent-queue-steer-message";

// the key and the names it was given, so a test reads which words were asked for
vi.mock("@semoss/i18n", async (importOriginal) => ({
	...(await importOriginal<typeof import("@semoss/i18n")>()),
	useTranslation: () => ({
		t: (key: string, names?: { agent: string }) =>
			names ? `${key} [${names.agent}]` : key,
	}),
}));

test("shows the person's words and that they were sent while the agent worked", () => {
	render(
		<AgentQueueSteerMessage
			steer={{
				runId: "steer-1",
				text: "Use the 2026 numbers\nand round them",
				dateCreated: "2026-12-11 10:00:02",
				readAt: "2026-12-11 10:00:03.5",
			}}
		/>,
	);

	// line breaks are kept as typed
	expect(screen.getByText(/Use the 2026 numbers/).textContent).toBe(
		"Use the 2026 numbers\nand round them",
	);
	expect(screen.getByText("queue.readCaption [queue.agent]")).toBeVisible();
});

test("shows a rich message as its words, not its markup", () => {
	const { container } = render(
		<AgentQueueSteerMessage
			steer={{
				runId: "steer-1",
				text: "<p>Use the <b>2026</b> numbers</p><img src=x onerror=alert(1)>",
				userContentFormat: "html-v1",
				readAt: "2026-12-11 10:00:03.5",
			}}
		/>,
	);

	expect(screen.getByText("Use the 2026 numbers")).toBeVisible();
	expect(container.querySelector("img")).toBeNull();
	expect(container.querySelector("b")).toBeNull();
});
