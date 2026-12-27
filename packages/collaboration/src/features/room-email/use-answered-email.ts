import { useEffect, useState } from "react";
import type { WorkspaceMessage } from "@/features/collaboration/state/collaboration.types";
import { getMail } from "@/features/connectors/api/microsoft";
import type { InsightActions } from "@/lib/pixel";

interface Read {
	uid: string;
	message: WorkspaceMessage | null;
}

/** The one email a draft answers, read from the mailbox when its room has no thread to show it from. */
export function useAnsweredEmail(
	actions: InsightActions,
	uid: string | undefined,
): WorkspaceMessage | null {
	const [read, setRead] = useState<Read | null>(null);
	useEffect(() => {
		if (!uid) return;
		let isCurrent = true;
		getMail(actions, uid).then(
			(mail) => {
				if (!isCurrent) return;
				setRead({
					uid,
					message: {
						id: mail.uid,
						fromId: "",
						fromName: mail.from,
						subject: mail.subject,
						at: String(mail.receivedDate ?? mail.sentDate ?? ""),
						text: mail.body ?? "",
						displayBody: mail.displayBody,
					},
				});
			},
			() => {
				// the email stays out of view; the draft itself works without it
				if (isCurrent) setRead({ uid, message: null });
			},
		);
		return () => {
			isCurrent = false;
		};
	}, [actions, uid]);
	return uid && read?.uid === uid ? read.message : null;
}
