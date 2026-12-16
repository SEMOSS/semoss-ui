import { act, cleanup, render, waitFor } from "@testing-library/react";
import { afterEach, beforeEach, expect, it, vi } from "vitest";
import heroPhoto from "@/assets/img/today-hero.jpg";
import { CollaborationHeroPage } from "@/features/collaboration/components/collaboration-hero-page";
import { useTodayScene } from "./use-today-scene";

const insight = vi.hoisted(() => ({
	insightId: "session",
	actions: { run: vi.fn() },
}));
vi.mock("@semoss/sdk/react", () => ({ useInsight: () => insight }));
vi.mock("@/lib/brand", () => ({ useBrand: () => ({ images: {} }) }));

const decode = vi.fn();
const run = insight.actions.run;
const answer = (output: unknown) => ({
	pixelReturn: [{ output, operationType: ["OPERATION"] }],
});

function Home({ avatar }: { avatar?: string }) {
	const scene = useTodayScene(avatar);
	return <CollaborationHeroPage scene={scene}>Today</CollaborationHeroPage>;
}

let wide = true;
beforeEach(() => {
	wide = true;
	vi.stubGlobal("matchMedia", () => ({
		matches: wide,
		addEventListener: vi.fn(),
		removeEventListener: vi.fn(),
	}));
	vi.stubGlobal(
		"Image",
		class {
			decode = decode;
		},
	);
});

afterEach(() => {
	cleanup();
	vi.useRealTimers();
	vi.unstubAllGlobals();
	vi.resetAllMocks();
	sessionStorage.clear();
});

it("keeps the desk without reading any images for a hidden header or an owner without a studio", () => {
	const page = render(<Home />);
	expect(page.container.querySelector("img")).toHaveAttribute(
		"src",
		heroPhoto,
	);
	wide = false;
	page.rerender(<Home avatar="portrait" />);
	expect(run).not.toHaveBeenCalled();
});

it("stays still for the visit, then starts after the scene actually displayed, even with gaps", async () => {
	run.mockResolvedValueOnce(answer({ index: 1, image: "QQ==" }));
	const first = render(<Home avatar="portrait" />);
	expect(first.container.querySelector("img")).toBeNull();
	await waitFor(() =>
		expect(first.container.querySelector("img")).toHaveAttribute(
			"src",
			"data:image/jpeg;base64,QQ==",
		),
	);
	expect(first.container.querySelector("img")).toHaveAttribute("alt", "");
	first.rerender(<Home avatar="portrait" />);
	expect(run).toHaveBeenCalledExactlyOnceWith(
		"META | WorkGetTwinScene(start=[0]);",
	);
	first.unmount();

	run.mockResolvedValueOnce(answer({ index: 2, image: "Qg==" }));
	const second = render(<Home avatar="portrait" />);
	await waitFor(() =>
		expect(second.container.querySelector("img")).toHaveAttribute(
			"src",
			"data:image/jpeg;base64,Qg==",
		),
	);
	expect(run).toHaveBeenLastCalledWith("META | WorkGetTwinScene(start=[2]);");
	second.unmount();
	run.mockResolvedValueOnce(answer({}));
	render(<Home avatar="portrait" />);
	expect(run).toHaveBeenLastCalledWith("META | WorkGetTwinScene(start=[0]);");
});

it("keeps the fallback until the first scene finishes and then stops polling", async () => {
	vi.useFakeTimers();
	run.mockResolvedValueOnce(answer({ pending: true })).mockResolvedValueOnce(
		answer({ index: 0, image: "QQ==" }),
	);
	const page = render(<Home avatar="portrait" />);
	await act(() => vi.advanceTimersByTimeAsync(9_999));
	const photo = page.container.querySelector("img");
	expect(photo).toHaveAttribute("src", heroPhoto);
	await act(() => vi.advanceTimersByTimeAsync(30_000));
	expect(photo).toHaveAttribute("src", "data:image/jpeg;base64,QQ==");
	expect(run).toHaveBeenCalledTimes(2);
});

it("rotates across visits even if the tab cannot use session storage", async () => {
	vi.stubGlobal("sessionStorage", undefined);
	run.mockResolvedValueOnce(answer({ index: 0, image: "QQ==" }));
	const page = render(<Home avatar="portrait" />);
	await waitFor(() =>
		expect(page.container.querySelector("img")).toHaveAttribute(
			"src",
			"data:image/jpeg;base64,QQ==",
		),
	);
	page.unmount();
	run.mockResolvedValueOnce(answer({}));
	const next = render(<Home avatar="portrait" />);
	await waitFor(() =>
		expect(next.container.querySelector("img")).toHaveAttribute(
			"src",
			heroPhoto,
		),
	);
	expect(run).toHaveBeenLastCalledWith("META | WorkGetTwinScene(start=[1]);");
});

it("discards a late read after a reset and leaves the cursor alone on decode failure", async () => {
	let finish!: (value: ReturnType<typeof answer>) => void;
	run.mockReturnValueOnce(
		new Promise((resolve) => {
			finish = resolve;
		}),
	);
	const page = render(<Home avatar="first" />);
	page.rerender(<Home />);
	await act(async () => finish(answer({ index: 0, image: "QQ==" })));
	expect(decode).not.toHaveBeenCalled();
	decode.mockRejectedValueOnce(new Error("bad image"));
	run.mockResolvedValueOnce(answer({ index: 1, image: "Qg==" }));
	page.rerender(<Home avatar="second" />);
	await waitFor(() => expect(decode).toHaveBeenCalledOnce());
	expect(page.container.querySelector("img")).toHaveAttribute(
		"src",
		heroPhoto,
	);
	expect(sessionStorage.length).toBe(0);
});
