import { TriangleAlert } from "lucide-react";
import { Fragment, useState, useSyncExternalStore } from "react";
import {
	Alert,
	AlertDescription,
	AlertTitle,
	Badge,
	Button,
	cn,
	Muted,
	P,
} from "@semoss/ui/next";
import type { EmailDraftEditor } from "@/features/connectors/api/email-draft-editor";
import type { ApprovalContext } from "@/features/rooms/types/room";

type RecipientField = "to" | "cc" | "bcc";

const RECIPIENT_FIELDS: { field: RecipientField; label: string }[] = [
	{ field: "to", label: "To" },
	{ field: "cc", label: "Cc" },
	{ field: "bcc", label: "Bcc" },
];
const SENDERS_SHOWN = 3;

/** The address inside "Name <a@x.com>", else the trimmed text. */
function addressOf(value: string): string {
	const text = value.trim();
	const open = text.lastIndexOf("<");
	const close = text.lastIndexOf(">");
	return (
		open >= 0 && close > open ? text.slice(open + 1, close) : text
	).trim();
}

/**
 * The addresses in the editor, each marked new only when the backend listed it as new. An address
 * the owner typed after the check was never classified, and one they removed no longer counts.
 */
function flagRecipients(
	values: Partial<Record<RecipientField, string>>,
	context: ApprovalContext | undefined,
) {
	const newAddresses = new Set(
		(context?.recipients ?? [])
			.filter((recipient) => recipient.status === "new")
			// the backend splits on commas and semicolons only, so a new line can join two addresses in one entry
			.flatMap((recipient) => recipient.address.split(/[\s,;]+/))
			.filter((piece) => piece.includes("@"))
			.map((piece) => addressOf(piece).toLowerCase()),
	);
	const seen = new Map<string, number>();
	const recipients = RECIPIENT_FIELDS.flatMap(({ field }) =>
		(values[field] ?? "")
			.split(/[,;\n]/)
			// a piece with no "@" is not an address, such as half of a quoted "Doe, Jane"
			.filter((piece) => piece.includes("@"))
			.map((piece) => {
				const address = addressOf(piece);
				const normalized = address.toLowerCase();
				const base = `${field}:${normalized}`;
				const occurrence = seen.get(base) ?? 0;
				seen.set(base, occurrence + 1);
				return {
					key: `${base}:${occurrence}`,
					field,
					address,
					normalized,
					isNew: newAddresses.has(normalized),
				};
			}),
	);
	const newCount = new Set(
		recipients.filter((item) => item.isNew).map((item) => item.normalized),
	).size;
	return { recipients, newCount };
}

/** Why the owner should look twice before sending; empty when there is nothing to flag. */
function warningLines(
	context: ApprovalContext | undefined,
	newCount: number,
): string[] {
	if (!context) return [];
	const lines: string[] = [];
	if (context.untrusted) {
		lines.push(
			"The assistant read mail or chat content from outside you before this request.",
		);
		const senders = [
			...new Set(
				(context.sources ?? []).flatMap((source) =>
					source.from ? [source.from] : [],
				),
			),
		];
		const shown = senders.slice(0, SENDERS_SHOWN).join(", ");
		if (senders.length > SENDERS_SHOWN)
			lines.push(
				`Read from: ${shown} and ${senders.length - SENDERS_SHOWN} more.`,
			);
		else if (senders.length > 0) lines.push(`Read from: ${shown}.`);
	}
	if (newCount > 0)
		lines.push(
			newCount === 1
				? "1 recipient is new to you. Check the address marked New before you send."
				: `${newCount} recipients are new to you. Check the addresses marked New before you send.`,
		);
	// absent means no recipients were looked up (the viewer is not the owner), not a failed check
	if (context.resolved === false)
		lines.push(
			"The recipients could not be checked. Review every address before you send.",
		);
	return lines;
}

/**
 * Send or turn down a paused SendEmail call from the chat; Send runs the editor's own Send. When
 * the backend flagged the send, it says why above the buttons and marks each address that is new
 * to the owner. While a warning shows, the recipient line wraps instead of truncating, so no
 * address, such as a Bcc after a long To list, is cut off.
 */
export function EmailSendActions({
	draft,
	approvalContext,
	onSend,
	onReject,
}: {
	draft: EmailDraftEditor;
	approvalContext?: ApprovalContext;
	onSend: () => void;
	onReject: () => Promise<void>;
}) {
	const snapshot = useSyncExternalStore(
		draft.subscribe,
		draft.getSnapshot,
		draft.getSnapshot,
	);
	const [isRejecting, setIsRejecting] = useState(false);
	const [error, setError] = useState("");
	const isBusy = snapshot.isSending || snapshot.isSaving || isRejecting;
	const { recipients, newCount } = flagRecipients(
		snapshot.values,
		approvalContext,
	);
	const groups = RECIPIENT_FIELDS.map(({ field, label }) => ({
		field,
		label,
		items: recipients.filter((item) => item.field === field),
	})).filter((group) => group.items.length > 0);
	const lines = warningLines(approvalContext, newCount);
	return (
		<div className="border-border/60 flex flex-wrap items-center gap-2 border-t px-3 py-2">
			{lines.length > 0 && (
				<Alert className="border-warning/30 bg-warning/10 basis-full">
					<TriangleAlert aria-hidden="true" />
					<AlertTitle className="line-clamp-none">
						Check Before You Send
					</AlertTitle>
					<AlertDescription>
						{lines.map((line) => (
							<P key={line} className="text-sm">
								{line}
							</P>
						))}
					</AlertDescription>
				</Alert>
			)}
			<Muted
				className={cn(
					"min-w-0 flex-1 text-xs",
					lines.length > 0 ? "wrap-anywhere" : "truncate",
				)}
			>
				{groups.length === 0
					? "No recipients yet"
					: groups.map((group, groupIndex) => (
							<Fragment key={group.field}>
								{groupIndex > 0 && " · "}
								{`${group.label} `}
								{group.items.map((item, index) => (
									<Fragment key={item.key}>
										{index > 0 && ", "}
										{item.isNew ? (
											<>
												<span dir="ltr">
													{item.address}
												</span>{" "}
												<Badge
													variant="outline"
													className="border-warning/40 bg-warning/10 text-warning align-middle"
													title="You have not written to this address before"
												>
													New
												</Badge>
											</>
										) : (
											item.address
										)}
									</Fragment>
								))}
							</Fragment>
						))}
				{snapshot.values.subject ? ` · ${snapshot.values.subject}` : ""}
			</Muted>
			<Button
				type="button"
				variant="outline"
				className="min-h-9 pointer-coarse:min-h-11"
				disabled={isBusy}
				onClick={async () => {
					setIsRejecting(true);
					setError("");
					try {
						await onReject();
					} catch (cause) {
						setError(
							cause instanceof Error
								? cause.message
								: "Could not reject this send. Try again.",
						);
					} finally {
						setIsRejecting(false);
					}
				}}
			>
				Don't send
			</Button>
			{error && (
				<Alert variant="destructive" className="basis-full">
					<AlertDescription>{error}</AlertDescription>
				</Alert>
			)}
			<Button
				type="button"
				className="min-h-9 pointer-coarse:min-h-11"
				disabled={isBusy || snapshot.isSent}
				onClick={onSend}
			>
				{snapshot.isSending ? "Sending…" : "Send"}
			</Button>
		</div>
	);
}
