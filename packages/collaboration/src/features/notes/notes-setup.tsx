import { useState } from "react";
import { useInsight } from "@semoss/sdk/react";
import { Button } from "@semoss/ui/button";
import { Spinner } from "@semoss/ui/spinner";
import { toast } from "@semoss/ui/toast";
import { P } from "@semoss/ui/typography";
import { setupNotes, type WikiBundle } from "@/features/settings/api/wiki";

const options = {
	initialize: [
		"Initialize my notes",
		"Set up your personal notebook using your profile. You can add starter notes next.",
	],
	repair: [
		"Repair notes",
		"Restore missing files and folders and reconnect existing notes to the index. This also updates the notebook format.",
	],
	upgrade: [
		"Upgrade notes",
		"Add the latest template guidance while keeping your notes and custom templates.",
	],
	build: [
		"Build starter notes",
		"Create an editable work overview from your saved profile, workstreams and important people. If you're starting fresh, you'll get a few questions to fill in. No email scan or AI request.",
	],
} as const;

export function NotesSetup({
	bundle,
	onComplete,
}: {
	bundle: WikiBundle;
	onComplete: (path: string) => void;
}) {
	const { actions } = useInsight();
	const [busy, setBusy] = useState(false);
	const [error, setError] = useState("");
	const state = bundle.setupState;
	if (!state) return null;
	if (state === "unsupported")
		return (
			<P className="text-muted-foreground text-sm">
				This notebook uses a version this server cannot update.
			</P>
		);
	if (state === "ready" && bundle.activePageCount !== 0) return null;
	const action = state === "ready" ? "build" : state;
	const [label, detail] = options[action];
	const run = async () => {
		setError("");
		setBusy(true);
		try {
			const result = await setupNotes(actions, action);
			toast.add({
				type: "success",
				title: result.changed
					? action === "build"
						? "Work overview created"
						: "Notes are ready"
					: "Notes are already up to date",
			});
			onComplete(
				action === "build" && result.changed
					? "concepts/work-overview.md"
					: "index.md",
			);
		} catch (cause) {
			setError(
				cause instanceof Error
					? cause.message
					: "Could not update Notes.",
			);
		} finally {
			setBusy(false);
		}
	};
	return (
		<div className="bg-muted/30 flex flex-col items-start gap-3 rounded-lg border p-4">
			<div className="space-y-1">
				<P className="text-sm font-medium">
					{action === "initialize"
						? "Get started with Notes"
						: action === "build"
							? "Your first note"
							: action === "upgrade"
								? `Notes update available - v${bundle.wikiVersion} to v${bundle.latestWikiVersion}`
								: "Notes setup is incomplete"}
				</P>
				<P className="text-muted-foreground max-w-prose text-sm">
					{detail}
				</P>
			</div>
			{error && (
				<P role="alert" className="text-destructive text-sm">
					{error}
				</P>
			)}
			<Button
				type="button"
				size="sm"
				disabled={busy}
				onClick={() => void run()}
			>
				{busy && <Spinner />}
				{label}
			</Button>
		</div>
	);
}
