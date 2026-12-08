import type {
	PlaywrightLocator,
	PlaywrightPage,
} from "@tinybrowser/wasm/playwright";
import type { AppTestRecording, AppTestStep } from "./app-test.types";
import type { TinyBrowserResult } from "./tinybrowser.types";

/** Validate navigation against the frozen app root, including hash/query routes. */
const destination = (root: string, path: string): string => {
	const base = new URL(root);
	const url = new URL(path, base);
	if (
		url.origin !== base.origin ||
		!url.pathname.startsWith(base.pathname) ||
		url.username ||
		url.password
	)
		throw new Error(
			"TEST_PREVIEW_NAVIGATION_BLOCKED: Navigation must stay inside this app",
		);
	return url.href;
};

/** Replay saved platform steps through TinyBrowser's direct JS API, without CDP. */
export const replayTinyBrowser = async (
	page: PlaywrightPage,
	root: string,
	recording: AppTestRecording,
	signal: AbortSignal,
	onProgress: (step: number, total: number) => void,
): Promise<TinyBrowserResult> => {
	const result: TinyBrowserResult = {
		status: "PASSED",
		stepsAttempted: 0,
		stepsCompleted: 0,
	};
	let runtimeError = "";
	page.on("pageerror", () => {
		runtimeError =
			"TEST_BROWSER_SCRIPT_ERROR: The app raised an unhandled JavaScript error in TinyBrowser";
	});
	const checkBoundary = (): void => {
		signal.throwIfAborted();
		destination(root, page.url());
		if (runtimeError) throw new Error(runtimeError);
	};
	const route = async (path: string, timeout: number): Promise<void> => {
		const expected = new URL(destination(root, path));
		await page.waitForURL(
			(url) => {
				if (
					url.origin !== expected.origin ||
					url.search !== expected.search ||
					url.hash !== expected.hash
				)
					return false;
				const pathMatches = url.pathname === expected.pathname;
				const portalRoot =
					recording.routeMatch === "PORTAL_ROOT" &&
					[url.pathname, expected.pathname].every(
						(path) =>
							path === new URL(root).pathname ||
							path === `${new URL(root).pathname}index.html`,
					);
				return pathMatches || portalRoot;
			},
			{ timeout, signal },
		);
	};
	const execute = async (step: AppTestStep): Promise<void> => {
		const timeout = step.timeoutMs ?? 5000;
		const options = { timeout, signal };
		const until = performance.now() + timeout;
		checkBoundary();
		if (step.framePath?.length)
			throw new Error(
				"TEST_BROWSER_STEP_UNSUPPORTED: Nested frame steps are not supported by this experimental WASM adapter",
			);
		if (step.pagePath !== undefined) await route(step.pagePath, timeout);
		if (step.type === "NAVIGATE") {
			await page.goto(destination(root, step.path ?? ""), {
				...options,
				waitUntil: "domcontentloaded",
			});
			checkBoundary();
			return;
		}
		if (step.type === "ASSERT_URL") {
			await route(step.path ?? "", timeout);
			return;
		}
		const locator = page.locator(step.selector ?? "");
		const expect = async (
			condition: () => Promise<boolean>,
		): Promise<void> => {
			while (!(await condition())) {
				checkBoundary();
				if (performance.now() >= until)
					throw new Error(`Expected ${step.type} was not satisfied`);
				await page.raw.waitForIdle({
					timeoutMs: Math.min(
						100,
						Math.max(1, Math.ceil(until - performance.now())),
					),
					maxSteps: 100,
					signal,
				});
			}
		};
		const unique = async (target: PlaywrightLocator): Promise<void> => {
			const count = await target.count();
			if (count > 1)
				throw new Error(
					"AMBIGUOUS_SELECTOR: The selector matched multiple elements",
				);
		};
		if (step.type !== "ASSERT_COUNT" && step.type !== "ASSERT_ABSENT")
			await unique(locator);
		switch (step.type) {
			case "CLICK":
				await locator.click(options);
				break;
			case "FILL":
				if (
					(await locator.getAttribute("type"))?.toLowerCase() ===
					"password"
				)
					throw new Error(
						"TEST_BROWSER_STEP_UNSUPPORTED: Password replay is not supported",
					);
				await locator.fill(step.value ?? "", options);
				break;
			case "SELECT":
				await locator.selectOption(step.value ?? "", options);
				break;
			case "CHECK":
				if (step.checked) await locator.check(options);
				else await locator.uncheck(options);
				break;
			case "KEY":
				await locator.press(step.key ?? "", options);
				break;
			case "SCROLL":
				await locator.evaluate(
					(element, point) => {
						if (element instanceof Element)
							element.scrollTo(point.x, point.y);
					},
					{ x: step.x ?? 0, y: step.y ?? 0 },
				);
				break;
			case "ASSERT_TEXT":
				await expect(async () => {
					const text = ((await locator.textContent()) ?? "")
						.replace(/\s+/g, " ")
						.trim();
					const expected = (step.text ?? "")
						.replace(/\s+/g, " ")
						.trim();
					return step.exact
						? text === expected
						: text.includes(expected);
				});
				break;
			case "ASSERT_VISIBLE":
				await locator.waitFor({ ...options, state: "visible" });
				break;
			case "ASSERT_HIDDEN":
				await locator.waitFor({ ...options, state: "hidden" });
				break;
			case "ASSERT_ABSENT":
				await expect(async () => (await locator.count()) === 0);
				break;
			case "ASSERT_COUNT":
				await expect(
					async () => (await locator.count()) === step.count,
				);
				break;
			case "ASSERT_VALUE":
				await expect(
					async () => (await locator.inputValue()) === step.value,
				);
				break;
			case "ASSERT_CHECKED":
				await expect(
					async () => (await locator.isChecked()) === step.checked,
				);
				break;
			case "WAIT_FOR":
				await locator.waitFor({ ...options, state: step.state });
				break;
			case "DRAG":
				throw new Error(
					"TEST_BROWSER_STEP_UNSUPPORTED: Drag steps require a native backend browser in this first WASM adapter",
				);
			default:
				throw new Error(
					"TEST_BROWSER_STEP_UNSUPPORTED: Unsupported recording step type",
				);
		}
		await page.raw.waitForIdle({
			timeoutMs: Math.max(1, Math.ceil(until - performance.now())),
			maxSteps: 1000,
			signal,
		});
		checkBoundary();
	};
	try {
		await page.goto(destination(root, recording.startPath), {
			waitUntil: "domcontentloaded",
			timeout: 20000,
			signal,
		});
		for (const [index, step] of recording.steps.entries()) {
			result.stepsAttempted = index + 1;
			onProgress(index + 1, recording.steps.length);
			await execute(step);
			result.stepsCompleted = index + 1;
		}
	} catch (failure) {
		const message =
			failure instanceof Error
				? failure.message
				: "TinyBrowser replay failed";
		const environment = /^(TEST_BROWSER_|TEST_PREVIEW_)/.test(message);
		result.status = environment ? "ERROR" : "FAILED";
		result.classification =
			message.match(/^([A-Z_]+):/)?.[1] ?? "REGRESSION_SUSPECTED";
		result.reason = message.slice(0, 1000);
	} finally {
		if (recording.cleanupSteps?.length) {
			result.cleanup = {
				status: "PASSED",
				stepsAttempted: 0,
				stepsCompleted: 0,
			};
			try {
				for (const [index, step] of recording.cleanupSteps.entries()) {
					result.cleanup.stepsAttempted = index + 1;
					await execute(step);
					result.cleanup.stepsCompleted = index + 1;
				}
			} catch {
				result.cleanup.status = "ERROR";
				if (result.status === "PASSED") {
					result.status = "ERROR";
					result.classification = "CLEANUP_FAILED";
					result.reason =
						"The recorded cleanup could not finish in TinyBrowser";
				}
			}
		}
	}
	return result;
};
