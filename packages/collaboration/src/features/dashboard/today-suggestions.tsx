import {
	CalendarDays,
	FileSpreadsheet,
	NotepadText,
	Presentation,
	Sparkles,
	Zap,
} from "lucide-react";
import { useNavigate } from "react-router";
import { Button } from "@semoss/ui/button";
import { isBrainEnabled } from "@/features/collaboration/state/collaboration.types";
import { useOptionalCollaborationSession } from "@/features/collaboration/state/collaboration-session.context";

const SUGGESTIONS = [
	{
		label: "What do I need to do today?",
		icon: CalendarDays,
		prompt: "Look at my mail, chats and calendar and tell me what I need to do today, most important first.",
	},
	{
		label: "Prep me for my next meeting",
		icon: NotepadText,
		prompt: "Prepare me for my next meeting today: who is in it, the latest threads with them, files shared, what I owe them and questions to ask.",
	},
	{
		label: "What am I waiting on?",
		icon: Zap,
		prompt: "What am I waiting on from other people, how long has each been waiting, and who should I nudge?",
	},
];

const LIVE_SUGGESTIONS = [
	{
		label: "What needs me?",
		icon: Sparkles,
		prompt: "Scan my Focused Inbox and tell me what needs my reply or action today, most urgent first.",
	},
	{
		label: "Prep my meetings today",
		icon: CalendarDays,
		prompt: "Look at my calendar today and prepare me for my meetings: attendees, recent email threads, shared files, and open questions.",
	},
	{
		label: "Create a deck",
		icon: Presentation,
		prompt: "Create a PowerPoint deck (.pptx) for me. Ask what topic, audience, and source emails or files to build it from.",
	},
	{
		label: "Review a spreadsheet",
		icon: FileSpreadsheet,
		prompt: "Help me review and analyze an Excel spreadsheet (.xlsx) from my OneDrive or attachments.",
	},
];

/** Starter questions fill the ask box; nothing is sent until the owner presses Send. */
export function TodaySuggestions() {
	const navigate = useNavigate();
	const brainEnabled = isBrainEnabled(
		useOptionalCollaborationSession()?.state.settings,
	);
	const items = brainEnabled ? SUGGESTIONS : LIVE_SUGGESTIONS;
	return (
		<div className="mt-4 flex flex-wrap justify-center gap-3">
			{items.map(({ label, icon: Icon, prompt }) => (
				<Button
					key={label}
					type="button"
					variant="outline"
					className="bg-card h-11 rounded-full px-5 has-[>svg]:px-5"
					onClick={() =>
						void navigate("/", { replace: true, state: { prompt } })
					}
				>
					<Icon aria-hidden="true" />
					{label}
				</Button>
			))}
		</div>
	);
}
