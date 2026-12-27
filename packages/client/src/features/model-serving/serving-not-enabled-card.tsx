import { ArrowRight, Check, Copy, RefreshCw } from "lucide-react";
import { type ReactElement, type ReactNode, useEffect, useState } from "react";
import { Badge } from "@semoss/ui/badge";
import { Button } from "@semoss/ui/button";
import { Spinner } from "@semoss/ui/spinner";
import { toast } from "@semoss/ui/toast";
import { H3, Muted, P } from "@semoss/ui/typography";
import { copyTextToClipboard } from "@semoss/utility/clipboard";

/** True when the backend reports KServe is turned off (`KSERVE_ENABLED` not true). */
export function isKserveDisabledError(error: string | null): boolean {
	return (
		error !== null &&
		/not configured.*KSERVE_ENABLED\s*=\s*true/i.test(error)
	);
}

/** True when the backend reports NVIDIA Run:ai is turned off (`RUNAI_ENABLED` not true). */
export function isRunaiDisabledError(error: string | null): boolean {
	return (
		error !== null &&
		/not configured.*RUNAI_ENABLED\s*=\s*true/i.test(error)
	);
}

/** True when `RUNAI_ENABLED=true` is set, but a required Run:ai setting is missing. */
export function isRunaiIncompleteConfigError(error: string | null): boolean {
	return (
		error !== null &&
		/must be set when RUNAI_ENABLED\s*=\s*true/i.test(error)
	);
}

/** Props for {@link ServingNotEnabledCard}. */
export interface ServingNotEnabledCardProps {
	icon: ReactNode;
	title: string;
	badge?: string;
	description: string;
	/** Optional specific configuration detail (e.g. a missing required key). */
	detail?: string | null;
	configTitle?: string;
	configSnippet: string;
	footnote?: string;
	isChecking?: boolean;
	onRecheck: () => void;
	switchLabel?: string;
	onSwitchPlatform?: () => void;
}

/**
 * Calm, neutral setup state shown when an optional model-serving platform
 * (NVIDIA Run:ai or KServe) is not enabled in RDF_Map.prop / environment.
 */
export function ServingNotEnabledCard({
	icon,
	title,
	badge = "Not enabled",
	description,
	detail,
	configTitle = "Add to RDF_Map.prop or environment variables",
	configSnippet,
	footnote,
	isChecking = false,
	onRecheck,
	switchLabel,
	onSwitchPlatform,
}: ServingNotEnabledCardProps): ReactElement {
	const [copied, setCopied] = useState(false);

	useEffect(() => {
		if (!copied) return;
		const timer = setTimeout(() => setCopied(false), 2_000);
		return () => clearTimeout(timer);
	}, [copied]);

	const handleCopy = (): void => {
		void copyTextToClipboard(configSnippet, {
			onSuccess: () => setCopied(true),
			onError: (message) => toast.add({ type: "error", title: message }),
		});
	};

	return (
		<section
			aria-label={title}
			className="bg-card border-edge flex w-full flex-col gap-6 rounded-3xl border p-6 shadow-xs sm:p-8"
		>
			<div className="flex max-w-2xl items-start gap-4">
				<div className="bg-secondary text-muted-foreground flex size-10 shrink-0 items-center justify-center rounded-lg border">
					{icon}
				</div>
				<div className="flex min-w-0 flex-col gap-1.5">
					<div className="flex flex-wrap items-center gap-2">
						<H3 className="text-base font-semibold tracking-tight">
							{title}
						</H3>
						<Badge variant="secondary" className="font-normal">
							{badge}
						</Badge>
					</div>
					<P className="text-muted-foreground text-sm leading-relaxed">
						{description}
					</P>
					{detail ? (
						<div className="bg-secondary text-foreground mt-1 rounded-md border px-3 py-2 text-xs break-words">
							{detail}
						</div>
					) : null}
				</div>
			</div>

			<div className="bg-secondary flex max-w-2xl flex-col gap-2.5 rounded-lg border p-4">
				<div className="flex items-center justify-between gap-2">
					<span className="text-muted-foreground text-xs font-medium">
						{configTitle}
					</span>
					<Button
						type="button"
						size="sm"
						variant="ghost"
						className="h-7 gap-1.5 px-2 text-xs"
						onClick={handleCopy}
					>
						{copied ? (
							<>
								<Check className="size-3.5" aria-hidden />
								Copied
							</>
						) : (
							<>
								<Copy className="size-3.5" aria-hidden />
								Copy
							</>
						)}
					</Button>
				</div>
				<pre className="text-foreground overflow-x-auto font-mono text-xs leading-relaxed">
					<code>{configSnippet}</code>
				</pre>
				{footnote ? (
					<Muted className="text-xs">{footnote}</Muted>
				) : null}
			</div>

			<div className="flex flex-wrap items-center gap-2">
				<Button
					type="button"
					variant="outline"
					size="sm"
					onClick={onRecheck}
					disabled={isChecking}
				>
					{isChecking ? (
						<Spinner className="size-4" />
					) : (
						<RefreshCw className="size-4" aria-hidden />
					)}
					Check Again
				</Button>
				{onSwitchPlatform && switchLabel ? (
					<Button
						type="button"
						variant="ghost"
						size="sm"
						onClick={onSwitchPlatform}
					>
						{switchLabel}
						<ArrowRight className="size-3.5" aria-hidden />
					</Button>
				) : null}
			</div>
		</section>
	);
}
