import type { ConnectorSaveRequest } from "../../core/use-connector-saver";
import { readMicrosoftSavedPath } from "../microsoft.parsers";
import { MICROSOFT_PIXELS } from "../microsoft.pixels";
import type { TeamsImage, TeamsMessage } from "../microsoft.types";

/** Where a message was posted: in a chat, or in a channel thread. */
export type TeamsImageHome =
	| { chatId: string }
	| {
			teamId: string;
			channelId: string;
			/** The thread's first message, which a reply is read through. */
			threadId: string;
	  };

/**
 * When a message was posted, in the viewer's own time zone like the date shown
 * beside the message. The time has no colons or dots, which a file name may not
 * have or could be taken for an extension.
 *
 * @param createdDateTime - The message's creation time, as Graph wrote it.
 * @return The date and time, or null when there is none or it is not a date.
 */
const postedAt = (
	createdDateTime: string | null | undefined,
): string | null => {
	const date = createdDateTime ? new Date(createdDateTime) : null;
	if (!date || Number.isNaN(date.getTime())) {
		return null;
	}
	const pad = (value: number) => String(value).padStart(2, "0");
	return `${date.getFullYear()}-${pad(date.getMonth() + 1)}-${pad(date.getDate())} ${pad(date.getHours())}-${pad(date.getMinutes())}-${pad(date.getSeconds())}`;
};

/**
 * The name a pasted image is saved under: its label, when it was posted, and
 * its place when the message holds several. It has no extension, which the
 * backend adds from the image itself.
 *
 * @param label - What a pasted image is called, such as "Pasted image".
 * @param message - The message holding the image.
 * @param index - The image's place among the message's images.
 * @return The file name, without an extension.
 */
const pastedImageFileName = (
	label: string,
	message: TeamsMessage,
	index: number,
): string => {
	const parts = [
		label,
		postedAt(message.createdDateTime),
		message.images.length > 1 ? index + 1 : null,
	];
	return parts
		.filter((part) => part !== undefined && part !== null)
		.join(" ");
};

/**
 * How to save an image pasted into a Teams message into the insight. A pasted
 * image is downloaded by its id, which only the request holds: no title, label
 * or file name shows it.
 *
 * @param home - Where the message was posted.
 * @param message - The message holding the image.
 * @param label - What a pasted image is called, such as "Pasted image".
 * @return A factory for the save request of one of the message's images.
 */
export const teamsImageRequests =
	(home: TeamsImageHome, message: TeamsMessage, label: string) =>
	(image: TeamsImage, index: number): ConnectorSaveRequest => {
		const name = pastedImageFileName(label, message, index);
		return {
			// a message id is a number, so this key is never mistaken for a chat's,
			// whose id starts with 19: or 48:
			key: `${message.id}:${image.id}`,
			name: name,
			source: {
				kind: "download",
				readSavedPath: readMicrosoftSavedPath,
				fileName: name,
				buildPixel: (fileName) =>
					MICROSOFT_PIXELS.teamsDownloadAttachment(
						"chatId" in home
							? {
									chatId: home.chatId,
									messageId: message.id,
									attachmentId: image.id,
									fileName: fileName,
								}
							: {
									teamId: home.teamId,
									channelId: home.channelId,
									messageId: home.threadId,
									replyId:
										message.id === home.threadId
											? undefined
											: message.id,
									attachmentId: image.id,
									fileName: fileName,
								},
					),
			},
		};
	};
