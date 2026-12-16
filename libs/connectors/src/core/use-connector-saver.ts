import { useCallback, useEffect, useRef, useState } from "react";
import { useTranslation } from "@semoss/i18n";
import { useInsight } from "@semoss/sdk/react";
import { toast } from "@semoss/ui/next";
import type {
	ConnectorSavedItemsProps,
	ConnectorViewerProps,
	ConnectorViewerService,
} from "./connector.types";
import { type ConnectorSaveSource, saveToInsight } from "./connector-files";
import {
	classifyConnectorError,
	getConnectorErrorKey,
} from "./connector-pixel";

/** One item to save. */
export interface ConnectorSaveRequest {
	/** Identifies the item, so its row can show that it is being saved. */
	key: string;
	/** The item's name, for messages. */
	name: string;
	/** How to put it into the insight's files. */
	source: ConnectorSaveSource;
	/** The drive a drive file is in, when known, which the saved file then names. */
	driveId?: string;
}

/** What {@link useConnectorSaver} returns. */
export interface ConnectorSaver {
	/** The save action's label, such as `Save to Chat files`. */
	saveLabel: string;
	/** Whether the item with this key is being saved. */
	isBusy: (key: string) => boolean;
	/**
	 * What to say where the item with this key would be offered for saving,
	 * when the host already holds it; undefined for an item it does not hold.
	 */
	savedLabel: (key: string) => string | undefined;
	/**
	 * What a held item's remove action needs, spread into its row or bar:
	 * empty for an item the host does not hold, and where it cannot take one
	 * out.
	 */
	unsaveOf: (key: string) => { onUnsave?: () => void; unsaveLabel?: string };
	/** Save an item into the insight's files. */
	save: (request: ConnectorSaveRequest) => void;
	/** Fetch a file and open it when the host supports file previews. */
	open?: (request: ConnectorSaveRequest) => void;
	/**
	 * Save an item, then add it to the conversation. Undefined when the host
	 * takes nothing into its context, so the action can be left out.
	 */
	addToContext?: (request: ConnectorSaveRequest) => void;
}

/**
 * Save items from a viewer into the current insight's files, and hand them to
 * the host: to its context, or to whatever it does with a saved file.
 *
 * Failures are shown as toasts. A save that finishes after the viewer is gone
 * still reaches the host, because the file exists by then.
 *
 * @param service - The viewer saving the items.
 * @param host - What the host passed the viewer.
 * @return The save actions.
 */
export const useConnectorSaver = (
	service: ConnectorViewerService,
	host: ConnectorViewerProps & ConnectorSavedItemsProps,
): ConnectorSaver => {
	const {
		saveTargetName,
		onSaved,
		onOpenFile,
		onAddToContext,
		prepareSave,
		savedItems,
	} = host;
	const { insightId } = useInsight();
	const { t } = useTranslation("connectors");
	const [busyKeys, setBusyKeys] = useState<ReadonlySet<string>>(
		() => new Set(),
	);
	// read synchronously, so a second click before the first render is ignored
	const runningKeysRef = useRef(new Set<string>());

	const isMountedRef = useRef(true);
	useEffect(() => {
		isMountedRef.current = true;
		return () => {
			isMountedRef.current = false;
		};
	}, []);

	const run = useCallback(
		async (
			request: ConnectorSaveRequest,
			intent: "save" | "context" | "open",
		): Promise<void> => {
			if (!insightId) {
				toast.error(
					t("actions.saveError", {
						name: request.name,
						message: t("errors.noInsight"),
					}),
				);
				return;
			}

			if (runningKeysRef.current.has(request.key)) {
				return;
			}
			runningKeysRef.current.add(request.key);
			setBusyKeys((previous) => new Set(previous).add(request.key));
			let release: (() => void) | undefined;
			try {
				const prepared = await prepareSave?.();
				if (typeof prepared === "function") release = prepared;
				const file = await saveToInsight(
					insightId,
					service,
					request.source,
				);
				if (intent === "open" && onOpenFile) {
					onOpenFile(file);
				} else if (intent === "context" && onAddToContext) {
					onAddToContext(file);
				} else if (onSaved) {
					onSaved({
						...file,
						itemKey: request.key,
						...(request.driveId && { driveId: request.driveId }),
					});
				} else {
					toast.success(t("actions.saved", { name: file.name }));
				}
			} catch (error) {
				const info = classifyConnectorError(error);
				toast.error(
					t(
						intent === "context"
							? "actions.contextError"
							: "actions.saveError",
						{
							name: request.name,
							message: t(getConnectorErrorKey(info), {
								message: info.message,
							}),
						},
					),
				);
			} finally {
				if (typeof release === "function") release();
				runningKeysRef.current.delete(request.key);
				if (isMountedRef.current) {
					setBusyKeys((previous) => {
						const next = new Set(previous);
						next.delete(request.key);
						return next;
					});
				}
			}
		},
		[
			insightId,
			onAddToContext,
			onOpenFile,
			onSaved,
			prepareSave,
			service,
			t,
		],
	);

	const save = useCallback(
		(request: ConnectorSaveRequest) => {
			void run(request, "save");
		},
		[run],
	);

	const addToContext = useCallback(
		(request: ConnectorSaveRequest) => {
			void run(request, "context");
		},
		[run],
	);

	const open = useCallback(
		(request: ConnectorSaveRequest) => {
			void run(request, "open");
		},
		[run],
	);

	const unsave = useCallback(
		async (key: string): Promise<void> => {
			const remove = savedItems?.unsave?.run;
			if (!remove || runningKeysRef.current.has(key)) return;
			runningKeysRef.current.add(key);
			setBusyKeys((previous) => new Set(previous).add(key));
			try {
				await remove(key);
			} catch {
				// the host says how it went, and the item stays as it was
			} finally {
				runningKeysRef.current.delete(key);
				if (isMountedRef.current) {
					setBusyKeys((previous) => {
						const next = new Set(previous);
						next.delete(key);
						return next;
					});
				}
			}
		},
		[savedItems],
	);

	return {
		saveLabel: saveTargetName
			? t("actions.saveTo", { target: saveTargetName })
			: t("actions.save"),
		isBusy: (key) => busyKeys.has(key),
		savedLabel: (key) =>
			savedItems?.isSaved(key) ? savedItems.label : undefined,
		unsaveOf: (key) =>
			savedItems?.unsave && savedItems.isSaved(key)
				? {
						onUnsave: () => void unsave(key),
						unsaveLabel: savedItems.unsave.label,
					}
				: {},
		save: save,
		open: onOpenFile ? open : undefined,
		addToContext: onAddToContext ? addToContext : undefined,
	};
};
