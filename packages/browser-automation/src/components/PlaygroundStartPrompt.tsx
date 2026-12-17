import { ArrowRight, Globe2, PanelsTopLeft } from "lucide-react";
import { Button, Input, Spinner } from "@semoss/ui/next";

interface PlaygroundStartPromptProps {
	value: string;
	isCreating: boolean;
	startsRecording?: boolean;
	onChange: (value: string) => void;
	onOpen: () => void;
}

/** Gives Playground one place to start a recording. */
export function PlaygroundStartPrompt({
	value,
	isCreating,
	startsRecording = true,
	onChange,
	onOpen,
}: PlaygroundStartPromptProps) {
	return (
		<div className="browser-start flex min-w-0 flex-1 items-center justify-center overflow-auto p-5">
			<div className="my-auto flex w-full max-w-lg flex-col items-center gap-3 text-center">
				<div className="bg-primary/10 text-primary mb-2 rounded-2xl p-4">
					<PanelsTopLeft className="size-8" />
				</div>
				<h1 className="text-2xl font-semibold tracking-tight">
					Browser Automation
				</h1>
				<p className="text-muted-foreground text-sm">
					{startsRecording
						? "Open a website to start recording your steps."
						: "Enter a website to open it in the workspace."}
				</p>
				<form
					className="bg-card focus-within:ring-ring mt-4 flex w-full items-center gap-2 rounded-xl border p-2 shadow-sm focus-within:ring-2"
					onSubmit={(event) => {
						event.preventDefault();
						if (value.trim() && !isCreating) onOpen();
					}}
				>
					<Globe2 className="text-muted-foreground ml-2 size-4 shrink-0" />
					<Input
						aria-label="Website URL"
						value={value}
						onChange={(event) => onChange(event.target.value)}
						placeholder="https://example.com"
						className="min-w-0 flex-1 border-0 bg-transparent shadow-none focus-visible:ring-0 dark:bg-transparent"
					/>
					<Button
						type="submit"
						disabled={!value.trim() || isCreating}
					>
						Open {isCreating ? <Spinner /> : <ArrowRight />}
					</Button>
				</form>
			</div>
		</div>
	);
}
