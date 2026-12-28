import { Paperclip, Sparkles } from "lucide-react";
import { useCallback, useState } from "react";
import { useNavigate } from "react-router";
import { useInsight } from "@semoss/sdk/react";
import { Button } from "@semoss/ui/button";
import { z } from "@semoss/ui/form";
import { P } from "@semoss/ui/typography";
import { cn } from "@semoss/ui/utils";
import {
	formatDateToRelative,
	parseTimestampWithUtcDefault,
} from "@semoss/utility/date";
import { OutlookIcon } from "@/components/common/app-icons";
import { WhatNeedsMeCard } from "@/features/collaboration/components/what-needs-me-card";
import { callPixel, pixel } from "@/lib/pixel";
import { BriefPanel } from "./brief-panel";
import { useDashboard } from "./dashboard.context";
import { DashboardResourceStatus } from "./dashboard-resource-status";
import { useVisibleResource } from "./use-visible-resource";

const INBOX_SHOWN = 6;
const INBOX_INTERVAL = 3 * 60_000;

const inboxItemSchema = z.object({
	threadId: z.string(),
	conversationId: z.string().optional(),
	latestMessageId: z.string().optional(),
	subject: z.string().optional().default("(no subject)"),
	from: z
		.object({
			name: z.string().optional().default(""),
			address: z.string().optional().default(""),
		})
		.optional(),
	lastAt: z.string().optional().default(""),
	messageCount: z.number().optional().default(1),
	preview: z.string().optional().default(""),
	hasAttachments: z.boolean().optional().default(false),
	isRead: z.boolean().optional().default(true),
});

const inboxResponseSchema = z.object({
	items: z.array(inboxItemSchema).default([]),
	coverage: z.string().optional(),
});

type LiveInboxItem = z.infer<typeof inboxItemSchema>;

/**
 * Live-mode Focused Inbox panel (`COLLAB_BRAIN=false`): reads top 6 Focused Inbox threads via
 * `BrainSearchThreads(focusedOnly=true, limit=6)` and offers on-demand `"What needs me?"` triage.
 */
export function BriefInbox() {
	const { actions } = useInsight();
	const navigate = useNavigate();
	const {
		refreshRevision,
		microsoftSignedIn,
		connectMicrosoft365,
		isConnectingMicrosoft,
		setSource,
	} = useDashboard();
	const [showTriage, setShowTriage] = useState(false);

	const loadInbox = useCallback(async (): Promise<LiveInboxItem[]> => {
		void refreshRevision;
		const out = await callPixel(
			actions,
			pixel("BrainSearchThreads", {
				focusedOnly: true,
				limit: INBOX_SHOWN,
			}),
			inboxResponseSchema,
		);
		return out.items;
	}, [actions, refreshRevision]);

	const inbox = useVisibleResource(
		loadInbox,
		microsoftSignedIn === true,
		INBOX_INTERVAL,
	);

	const openItem = (item: LiveInboxItem) => {
		if (item.latestMessageId) {
			setSource({ kind: "email", id: item.latestMessageId });
			return;
		}
		void navigate("/", {
			replace: true,
			state: {
				prompt: `Read my email thread "${item.subject}" and summarize what it needs.`,
			},
		});
	};

	const rows = inbox.data ?? [];

	const isCheckingConnection = microsoftSignedIn === undefined;

	return (
		<BriefPanel
			title="Recent inbox"
			detail={
				<Button
					type="button"
					variant={showTriage ? "secondary" : "outline"}
					size="sm"
					onClick={() => setShowTriage((current) => !current)}
				>
					<Sparkles aria-hidden="true" className="size-3.5" />
					What needs me?
				</Button>
			}
		>
			{showTriage && (
				<WhatNeedsMeCard
					compact
					onOpenMessage={(ask) => {
						if (ask.messageId)
							setSource({ kind: "email", id: ask.messageId });
					}}
				/>
			)}
			<DashboardResourceStatus
				disconnected={
					microsoftSignedIn === false
						? "Connect Microsoft 365 above to see your Focused Inbox."
						: undefined
				}
				error={inbox.error}
				loading={
					isCheckingConnection ||
					(microsoftSignedIn === true &&
						inbox.isLoading &&
						!inbox.data)
				}
				onRetry={inbox.refresh}
				onConnect={connectMicrosoft365}
				isConnecting={isConnectingMicrosoft}
				hideDisconnectedAction
			/>
			{microsoftSignedIn === true && !inbox.error && rows.length > 0 && (
				<ul>
					{rows.map((item) => {
						const sender =
							item.from?.name ||
							item.from?.address ||
							"Unknown sender";
						const timestamp = parseTimestampWithUtcDefault(
							item.lastAt,
						);
						const when = Number.isNaN(timestamp.valueOf())
							? ""
							: formatDateToRelative(item.lastAt);
						return (
							<li
								key={item.conversationId ?? item.threadId}
								className="group relative flex items-start gap-3"
							>
								<OutlookIcon className="mt-3.5 size-4 shrink-0" />
								<div className="flex min-w-0 flex-1 items-baseline justify-between gap-3 border-b py-3 group-last:border-b-0">
									<div className="min-w-0 flex-1">
										<button
											type="button"
											onClick={() => openItem(item)}
											className="focus-visible:after:ring-ring flex w-full min-w-0 cursor-pointer items-center gap-2 text-left text-sm font-medium after:absolute after:inset-0 after:rounded-lg hover:underline focus-visible:outline-none focus-visible:after:ring-2"
										>
											{!item.isRead && (
												<>
													<span
														aria-hidden="true"
														className="bg-primary size-2 shrink-0 rounded-full"
													/>
													<span className="sr-only">
														Unread:{" "}
													</span>
												</>
											)}
											<span
												className={cn(
													"truncate",
													!item.isRead &&
														"font-semibold",
												)}
											>
												{item.subject || "(no subject)"}
											</span>
											{item.hasAttachments && (
												<Paperclip
													aria-label="Has attachments"
													className="text-muted-foreground size-3.5 shrink-0"
												/>
											)}
										</button>
										<P className="text-muted-foreground truncate text-xs">
											{sender}
											{item.preview
												? ` · ${item.preview}`
												: ""}
										</P>
									</div>
									{when && (
										<span className="text-muted-foreground shrink-0 text-xs">
											{when}
										</span>
									)}
								</div>
							</li>
						);
					})}
				</ul>
			)}
			{microsoftSignedIn === true &&
				!inbox.error &&
				!inbox.isLoading &&
				inbox.data &&
				rows.length === 0 && (
					<P className="text-muted-foreground text-sm">
						Your Focused Inbox is clear right now.
					</P>
				)}
		</BriefPanel>
	);
}
