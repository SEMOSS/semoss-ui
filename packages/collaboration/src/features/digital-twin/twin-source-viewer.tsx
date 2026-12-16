import {
	type ConnectorSavedFile,
	type ConnectorSavedItems,
	MailboxView,
	type MailSelectAll,
	OneDriveViewer,
	TeamsChatViewer,
	type TeamsFilesSelectAll,
	TeamsFilesViewer,
} from "@semoss/connectors";
import { toast } from "@semoss/ui/toast";
import { connectorPersonPhotoUrl } from "@/features/collaboration/api/person-photo";
import { connectMicrosoft } from "@/features/connectors/api/microsoft";
import type { MeetingTranscript } from "./api/digital-twin";
import { TwinCalendarSource } from "./twin-calendar-source";
import type { TwinSourceId } from "./twin-sources";

interface TwinSourceViewerProps {
	/** The owner's place to pick from. */
	source: TwinSourceId;
	/** What the owner already put in: its rows say so in place of offering it again. */
	savedItems: ConnectorSavedItems;
	/** Takes an item once its viewer has saved it into the page's files. */
	onSaved: (file: ConnectorSavedFile) => void;
	/** Review a whole Outlook listing or the files under a Teams location. */
	onSelectAll?: (selection: MailSelectAll | TeamsFilesSelectAll) => void;
	/**
	 * Takes what was said in a meeting of the calendar. Given only where the
	 * server can read transcripts; the calendar then says which meetings have
	 * one.
	 */
	onAddTranscript?: (
		transcript: Extract<MeetingTranscript, { text: string }>,
	) => Promise<boolean>;
}

/**
 * One of the owner's own places, as its real viewer, to pick a twin's
 * knowledge from. Each row saves with "Save to Persona", in the owner's
 * own signed-in session; what happens to the saved file is the host's, and
 * so is which rows are marked as already put in.
 */
export function TwinSourceViewer({
	source,
	savedItems,
	onSaved,
	onSelectAll,
	onAddTranscript,
}: TwinSourceViewerProps) {
	const handleSignIn = async (): Promise<boolean> => {
		try {
			// called before the first await, so the sign in window opens inside the click
			await connectMicrosoft();
			return true;
		} catch (cause) {
			toast.add({
				type: "error",
				title: "Could not sign in to Microsoft 365.",
				description: cause instanceof Error ? cause.message : undefined,
			});
			return false;
		}
	};
	// the host names the place above the viewer, so the viewer leaves its own header out
	const viewer = {
		saveTargetName: "Persona",
		showHeader: false,
		onSaved,
		onSignIn: handleSignIn,
	};
	const host = { ...viewer, savedItems };
	switch (source) {
		// the place has a page of its own, so its rows lead with who each is from, under their Microsoft picture
		// where they have one, and mail takes its filters
		case "outlook":
			return (
				<MailboxView
					provider="microsoft"
					presentation="page"
					getPersonPhotoUrl={connectorPersonPhotoUrl}
					onSelectAll={onSelectAll}
					{...host}
				/>
			);
		// the calendar has no way to mark what was put in, so a meeting saved twice is copied twice
		case "calendar":
			return (
				<TwinCalendarSource
					viewer={viewer}
					onAddTranscript={onAddTranscript}
				/>
			);
		case "teams-chats":
			return (
				<TeamsChatViewer
					presentation="page"
					getPersonPhotoUrl={connectorPersonPhotoUrl}
					{...host}
				/>
			);
		case "onedrive":
			return <OneDriveViewer {...host} />;
		default:
			return <TeamsFilesViewer onSelectAll={onSelectAll} {...host} />;
	}
}
