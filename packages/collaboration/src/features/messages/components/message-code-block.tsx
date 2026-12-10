import { Check, Copy, Expand } from "lucide-react";
import { useEffect, useRef, useState } from "react";
import { Button } from "@semoss/ui/button";
import { Code, CodeContainer } from "@semoss/ui/code";
import {
	Dialog,
	DialogContent,
	DialogDescription,
	DialogHeader,
	DialogTitle,
} from "@semoss/ui/dialog";
import { Spinner } from "@semoss/ui/spinner";
import { toast } from "@semoss/ui/toast";
import { Tooltip, TooltipContent, TooltipTrigger } from "@semoss/ui/tooltip";
import { copyTextToClipboard } from "@semoss/utility";
import { normalizeCodeLanguage } from "../utils/normalize-code-language";

/** Inline generated code with a stable loading state and completed actions. */
export function MessageCodeBlock({
	code,
	language,
	isStreaming = false,
}: {
	code: string;
	language?: string | null;
	isStreaming?: boolean;
}) {
	const normalized = normalizeCodeLanguage(language);
	const [isExpanded, setIsExpanded] = useState(false);
	const [hasCopied, setHasCopied] = useState(false);
	const expandButton = useRef<HTMLButtonElement>(null);

	useEffect(() => {
		if (!hasCopied) return;
		const timer = window.setTimeout(() => setHasCopied(false), 1500);
		return () => window.clearTimeout(timer);
	}, [hasCopied]);

	async function handleCopy(): Promise<void> {
		try {
			await copyTextToClipboard(code);
			setHasCopied(true);
		} catch {
			toast.add({ type: "error", title: "Could not copy this code." });
		}
	}

	return (
		<>
			<div
				className="group/code border-border/60 bg-background my-2 overflow-hidden rounded-xl border"
				aria-busy={isStreaming}
			>
				<div className="border-border/50 bg-muted/30 flex min-h-8 items-center gap-2 border-b px-3 py-1">
					{isStreaming && (
						<Spinner
							aria-hidden="true"
							className="size-3 shrink-0 motion-reduce:animate-none"
						/>
					)}
					<span className="text-foreground min-w-0 flex-1 truncate font-mono text-xs">
						{isStreaming
							? `Generating ${normalized.label}…`
							: normalized.label}
					</span>
					<div
						className="flex h-8 w-16 shrink-0 items-center opacity-0 transition-opacity duration-150 ease-out group-focus-within/code:opacity-100 group-focus-within/code:duration-0 group-hover/code:opacity-100 data-[active=true]:opacity-100 motion-reduce:transition-none [@media(hover:none)]:opacity-100 [@media(pointer:coarse)]:opacity-100"
						data-active={isExpanded || hasCopied}
					>
						{!isStreaming && code && (
							<>
								<Tooltip>
									<TooltipTrigger
										render={
											<Button
												type="button"
												variant="ghost"
												size="icon-sm"
												aria-label={
													hasCopied
														? "Code copied"
														: "Copy code"
												}
												onClick={handleCopy}
											/>
										}
									>
										{hasCopied ? (
											<Check aria-hidden="true" />
										) : (
											<Copy aria-hidden="true" />
										)}
									</TooltipTrigger>
									<TooltipContent>
										{hasCopied ? "Copied" : "Copy code"}
									</TooltipContent>
								</Tooltip>
								<Tooltip>
									<TooltipTrigger
										render={
											<Button
												ref={expandButton}
												type="button"
												variant="ghost"
												size="icon-sm"
												aria-label="Expand code"
												onClick={() =>
													setIsExpanded(true)
												}
											/>
										}
									>
										<Expand aria-hidden="true" />
									</TooltipTrigger>
									<TooltipContent>Expand code</TooltipContent>
								</Tooltip>
							</>
						)}
					</div>
				</div>
				<section
					className="bg-muted/30 focus-visible:outline-ring max-h-96 overflow-auto p-3 focus-visible:outline-2 focus-visible:-outline-offset-2"
					aria-label={`${normalized.label} code`}
					// biome-ignore lint/a11y/noNoninteractiveTabindex: the bounded two-dimensional code scroller must be keyboard reachable
					tabIndex={0}
				>
					<CodeContainer className="min-w-max rounded-none bg-transparent p-0 whitespace-pre">
						{isStreaming ? (
							<code className="font-mono text-xs">{code}</code>
						) : (
							<Code
								code={code}
								language={normalized.language}
								className="text-xs"
							/>
						)}
					</CodeContainer>
				</section>
			</div>

			<Dialog open={isExpanded} onOpenChange={setIsExpanded}>
				<DialogContent
					className="flex max-h-dvh flex-col overflow-hidden sm:max-w-5xl"
					finalFocus={() => {
						expandButton.current?.focus({ preventScroll: true });
						return false;
					}}
				>
					<DialogHeader>
						<DialogTitle>{normalized.label} code</DialogTitle>
						<DialogDescription>
							Read-only generated code.
						</DialogDescription>
					</DialogHeader>
					<section
						className="border-border/60 bg-muted/20 focus-visible:outline-ring min-h-0 flex-1 overflow-auto rounded-xl border p-3 focus-visible:outline-2 focus-visible:-outline-offset-2"
						aria-label={`Expanded ${normalized.label} code`}
						// biome-ignore lint/a11y/noNoninteractiveTabindex: the expanded code scroller must be keyboard reachable
						tabIndex={0}
					>
						<CodeContainer className="min-w-max rounded-none bg-transparent p-0 whitespace-pre">
							<Code
								code={code}
								language={normalized.language}
								className="text-xs"
							/>
						</CodeContainer>
					</section>
				</DialogContent>
			</Dialog>
		</>
	);
}
