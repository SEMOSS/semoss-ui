import { useCallback } from "react";
import type {
	ConnectorPersonPhotoProps,
	ConnectorSavedFile,
	ConnectorViewerProps,
} from "@semoss/connectors";
import { useTranslation } from "@semoss/i18n";
import { FILE_PANEL_EVENTS, getFilePanelScope } from "@semoss/panels";
import { toast } from "@semoss/ui/toast";
import { connectorPersonPhotoUrl } from "../collaboration/api/person-photo";
import { useOptionalCollaborationSession } from "../collaboration/state/collaboration-session.context";
import { connectMicrosoft } from "../connectors/api/microsoft";
import { uploadRoomFiles } from "../rooms/api/upload-room-files";
import { sourceThreadFile } from "../rooms/source-import/source-thread-file";
import { useToolWorkbench } from "../tools/tool-workbench.context";
import { importChatMail } from "./api/import-chat-mail";
import { useRoomConnectors } from "./room-connectors.context";

/** Capture the chat that started the operation, even when saving outlives navigation. */
export function useRoomConnectorHost(): ConnectorViewerProps &
	ConnectorPersonPhotoProps & { ownerName?: string } {
	const ownerName =
		useOptionalCollaborationSession()?.state.liveProfile?.name;
	const { session } = useRoomConnectors();
	const { store, insightId, openFile } = useToolWorkbench();
	const { t } = useTranslation(["connectors", "room", "chatConnectors"]);
	const prepareSave = useCallback(async (): Promise<() => void> => {
		if (!session) throw new Error(t("connectors:errors.noInsight"));
		const release = session.retain();
		try {
			await session.create(session.getSnapshot().title);
			return release;
		} catch (error) {
			release();
			throw error;
		}
	}, [session, t]);
	const refreshFiles = useCallback(
		(file: ConnectorSavedFile) => {
			store
				.getState()
				.events.actions.emit(FILE_PANEL_EVENTS.FILES_CHANGED, {
					scope: getFilePanelScope({
						type: "INSIGHT",
						insightId: session?.insight.insightId ?? insightId,
					}),
					paths: [file.path],
				});
		},
		[store, session, insightId],
	);
	const onSaved = useCallback(
		(file: ConnectorSavedFile) => {
			refreshFiles(file);
			toast.add({
				type: "success",
				title: t("connectors:actions.saved", { name: file.name }),
			});
		},
		[refreshFiles, t],
	);
	const onAddToContext = useCallback(
		(file: ConnectorSavedFile) => {
			refreshFiles(file);
			session?.addContextFile({
				fileLocation: file.path,
				fileName: file.name,
			});
			toast.add({
				type: "success",
				title: t("chatConnectors:sources.added", { name: file.name }),
			});
		},
		[refreshFiles, session, t],
	);
	const onAddMailToContext = useCallback(
		async (messageId: string) => {
			if (!session) throw new Error(t("connectors:errors.noInsight"));
			const document = await importChatMail(
				session.insight.actions,
				messageId,
			);
			const [file] = await uploadRoomFiles(session.insight.insightId, [
				sourceThreadFile(document),
			]);
			session.addContextFile(file);
			refreshFiles({
				path: file.fileLocation,
				name: file.fileName,
				service: "outlook-mail",
			});
			toast.success(
				t("chatConnectors:sources.added", { name: file.fileName }),
			);
		},
		[refreshFiles, session, t],
	);
	const onOpenFile = useCallback(
		(file: ConnectorSavedFile) => {
			refreshFiles(file);
			openFile(
				file.path,
				file.name,
				session?.insight.insightId ?? insightId,
			);
		},
		[refreshFiles, openFile, session, insightId],
	);
	const onSignIn = useCallback(async (): Promise<boolean> => {
		// Start OAuth in the click before awaiting so popup blockers allow it.
		const attempt = connectMicrosoft();
		try {
			await attempt;
			return true;
		} catch (error) {
			toast.add({
				type: "error",
				title: t("chatConnectors:providers.connectError", {
					name: t("connectors:accounts.microsoft"),
					message: error instanceof Error ? error.message : "",
				}),
			});
			return false;
		}
	}, [t]);
	return {
		showHeader: false,
		saveTargetName: t("room:menuFileExplorer.name"),
		prepareSave: session ? prepareSave : undefined,
		onSaved,
		onOpenFile,
		onAddToContext: session ? onAddToContext : undefined,
		onAddMailToContext: session ? onAddMailToContext : undefined,
		onSignIn,
		getPersonPhotoUrl: connectorPersonPhotoUrl,
		ownerName,
	};
}
