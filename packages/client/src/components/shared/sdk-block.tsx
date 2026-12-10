import { Check, Copy } from "lucide-react";
import { useState } from "react";
import { CodeContainer } from "@semoss/ui/code";
import { toast } from "@semoss/ui/toast";

interface SdkBlockProps {
	/** Caption shown in the top bar (e.g. "access key"). */
	label: string;
	/** Code/text content rendered in the monospace body. */
	code: string;
	/** Optional data-testid for the copy button. */
	testId?: string;
}

export const SdkBlock = ({ label, code, testId }: SdkBlockProps) => {
	const [copied, setCopied] = useState(false);

	const handleCopy = async () => {
		try {
			await navigator.clipboard.writeText(code);
			setCopied(true);
			setTimeout(() => setCopied(false), 2000);
		} catch {
			toast.add({ type: "error", title: "Unable to copy code" });
		}
	};

	return (
		<div className="border-border overflow-hidden rounded-md border">
			<div className="border-border bg-muted flex items-center justify-between border-b px-3 py-1.5">
				<span className="text-muted-foreground font-mono text-xs">
					{label}
				</span>
				<button
					type="button"
					onClick={handleCopy}
					className="text-muted-foreground hover:bg-background hover:text-foreground ml-auto flex items-center gap-1 rounded px-2 py-0.5 text-xs transition-colors"
					data-testid={testId}
				>
					{copied ? (
						<>
							<Check className="size-3" />
							Copied
						</>
					) : (
						<>
							<Copy className="size-3" />
							Copy
						</>
					)}
				</button>
			</div>
			<div className="bg-muted/30 overflow-x-auto">
				<CodeContainer className="min-w-max rounded-none bg-transparent p-4 text-sm whitespace-pre">
					{code}
				</CodeContainer>
			</div>
		</div>
	);
};
