import { useEffect, useMemo, useState } from "react";
import { useSessionPixel } from "@semoss/sdk/react";
import { parseAppTestRunHistoryPage } from "@/api/app-testing";
import type { AppTestRunHistoryPage } from "./app-test.types";

interface AppTestHistoryState {
	page: AppTestRunHistoryPage | null;
	isLoading: boolean;
	error: string;
	refresh: () => void;
}

/** Read compact history and follow active runs without loading test definitions. */
export const useAppTestHistory = (
	appId: string,
	options: { recordingId?: string; offset?: number; runKey?: string } = {},
): AppTestHistoryState => {
	const { recordingId, offset = 0, runKey } = options;
	const filter = recordingId
		? `, recordingId=${JSON.stringify([recordingId])}`
		: "";
	const query = useSessionPixel<unknown>(
		`META | ListAppTestRuns(project=${JSON.stringify([appId])}${filter}, offset=[${offset}], limit=[20]);`,
	);
	const parsed = useMemo(() => {
		if (query.status !== "SUCCESS") return { page: null, error: "" };
		try {
			const page = parseAppTestRunHistoryPage(
				appId,
				query.data,
				recordingId,
			);
			// On a page switch, the SDK may expose the previous response until its effect starts the new read.
			return { page: page.offset === offset ? page : null, error: "" };
		} catch {
			return {
				page: null,
				error: "The test run history could not be read.",
			};
		}
	}, [appId, recordingId, offset, query.data, query.status]);
	const requestKey = JSON.stringify([appId, recordingId, offset]);
	const [previousRead, setPreviousRead] = useState<{
		key: string;
		page: AppTestRunHistoryPage;
	} | null>(null);
	useEffect(() => {
		if (parsed.page)
			setPreviousRead({ key: requestKey, page: parsed.page });
	}, [parsed.page, requestKey]);
	const isLoading =
		query.status === "INITIAL" ||
		query.status === "LOADING" ||
		(query.status === "SUCCESS" && !parsed.page && !parsed.error);
	// Keep this request's validated rows visible while the SDK clears its response during refresh.
	const page =
		parsed.page ??
		(isLoading && previousRead?.key === requestKey
			? previousRead.page
			: null);
	const error = query.error?.message ?? parsed.error;
	const { refresh } = query;
	useEffect(() => {
		if (runKey) refresh();
	}, [runKey, refresh]);
	const hasActiveRun =
		page?.latest.some((test) =>
			["QUEUED", "RUNNING"].includes(test.status),
		) ?? false;
	useEffect(() => {
		if (query.status !== "SUCCESS" || !hasActiveRun) return;
		const timer = window.setInterval(() => {
			if (document.visibilityState === "visible") refresh();
		}, 2000);
		return () => window.clearInterval(timer);
	}, [hasActiveRun, refresh, query.status]);
	return {
		page,
		error,
		refresh,
		isLoading,
	};
};
