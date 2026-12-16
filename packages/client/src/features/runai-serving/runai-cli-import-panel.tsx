import { CheckCircle2, Terminal, TriangleAlert } from "lucide-react";
import { type KeyboardEvent, type ReactElement, useId, useState } from "react";
import { Alert, AlertDescription } from "@semoss/ui/alert";
import { Button } from "@semoss/ui/button";
import { Field, FieldDescription, FieldLabel } from "@semoss/ui/field";
import { Textarea } from "@semoss/ui/textarea";
import { Muted } from "@semoss/ui/typography";
import {
	type ParsedRunaiCliCommand,
	parseRunaiCliCommand,
} from "./runai-inference-cli";

/** The Run:ai CLI import feedback shape. */
export interface RunaiCliImportFeedback {
	title: string;
	summary: string[];
	warnings: string[];
}

/** Props for {@link RunaiCliImportPanel}. */
export interface RunaiCliImportPanelProps {
	onImport: (parsed: ParsedRunaiCliCommand) => RunaiCliImportFeedback;
}

/** The Run:ai CLI import panel. */
export function RunaiCliImportPanel({
	onImport,
}: RunaiCliImportPanelProps): ReactElement {
	const inputId = useId();
	const [open, setOpen] = useState(false);
	const [rawText, setRawText] = useState("");
	const [error, setError] = useState<string | null>(null);
	const [feedback, setFeedback] = useState<RunaiCliImportFeedback | null>(
		null,
	);

	const handleParse = (): void => {
		const result = parseRunaiCliCommand(rawText);
		if (!result.ok || !result.value) {
			setError(result.error ?? "Could not parse the runai CLI command.");
			return;
		}
		setError(null);
		const nextFeedback = onImport(result.value);
		setFeedback(nextFeedback);
		setOpen(false);
	};

	const handleKeyDown = (event: KeyboardEvent<HTMLTextAreaElement>): void => {
		if ((event.metaKey || event.ctrlKey) && event.key === "Enter") {
			event.preventDefault();
			handleParse();
		}
	};

	return (
		<div className="flex flex-col gap-2">
			<div className="bg-muted/30 flex flex-col gap-3 rounded-lg border p-3">
				<div className="flex flex-wrap items-center justify-between gap-2">
					<div className="flex min-w-0 items-center gap-2">
						<Terminal
							className="text-muted-foreground size-4 shrink-0"
							aria-hidden
						/>
						<div className="flex min-w-0 flex-col">
							<span className="text-sm font-medium">
								Import from{" "}
								<code className="font-mono text-xs">runai</code>{" "}
								CLI
							</span>
							{!open ? (
								<Muted className="text-xs">
									Paste a{" "}
									<code className="font-mono">
										runai inference standard submit
									</code>{" "}
									command to fill all fields automatically.
								</Muted>
							) : null}
						</div>
					</div>
					<Button
						type="button"
						size="sm"
						variant="outline"
						onClick={() => {
							setOpen((prev) => !prev);
							setError(null);
						}}
					>
						{open ? "Close" : "Paste CLI"}
					</Button>
				</div>

				{open ? (
					<div className="flex flex-col gap-2.5">
						<Field>
							<FieldLabel htmlFor={inputId} className="sr-only">
								Run:ai CLI submit command
							</FieldLabel>
							<Textarea
								id={inputId}
								value={rawText}
								onChange={(e) => {
									setRawText(e.target.value);
									if (error) setError(null);
								}}
								onKeyDown={handleKeyDown}
								rows={4}
								spellCheck={false}
								className="bg-background font-mono text-xs"
								placeholder='runai inference standard submit ergo -p teamworks -i vllm/vllm-openai:latest -g 4 --cpu-core-request 32 --cpu-memory-request 256G --existing-pvc claimname=...,path=/models --command -- bash -c "exec vllm serve /models/Ergo ..."'
							/>
							<FieldDescription className="text-xs">
								Supports single-line and multi-line (
								<code className="font-mono">\</code>) commands,
								PVCs,{" "}
								<code className="font-mono">/dev/shm</code>,{" "}
								<code className="font-mono">-e</code> env vars
								(including{" "}
								<code className="font-mono">
									SECRET:name,key
								</code>
								), and{" "}
								<code className="font-mono">--command --</code>.
							</FieldDescription>
						</Field>

						{error ? (
							<Alert variant="destructive">
								<AlertDescription className="break-words">
									{error}
								</AlertDescription>
							</Alert>
						) : null}

						<div className="flex items-center justify-end gap-2">
							<Button
								type="button"
								size="sm"
								variant="ghost"
								onClick={() => {
									setOpen(false);
									setError(null);
								}}
							>
								Cancel
							</Button>
							<Button
								type="button"
								size="sm"
								onClick={handleParse}
								disabled={!rawText.trim()}
							>
								Parse &amp; Fill Form
							</Button>
						</div>
					</div>
				) : null}
			</div>

			{feedback ? (
				<Alert>
					<CheckCircle2 aria-hidden />
					<AlertDescription className="flex flex-col gap-1.5">
						<span className="font-medium">{feedback.title}</span>
						{feedback.summary.length > 0 ? (
							<span className="text-muted-foreground text-xs">
								{feedback.summary.join(" · ")}
							</span>
						) : null}
						{feedback.warnings.length > 0 ? (
							<div className="text-warning mt-1 flex flex-col gap-0.5 text-xs">
								{feedback.warnings.map((w) => (
									<span
										key={w}
										className="flex items-start gap-1.5"
									>
										<TriangleAlert
											className="mt-0.5 size-3.5 shrink-0"
											aria-hidden
										/>
										<span className="break-words">{w}</span>
									</span>
								))}
							</div>
						) : null}
					</AlertDescription>
				</Alert>
			) : null}
		</div>
	);
}
