import { ChevronRightIcon } from "lucide-react";
import { type ComponentProps, useState } from "react";
import { useTranslation } from "@semoss/i18n";
import { Button } from "@semoss/ui/button";
import {
	Collapsible,
	CollapsibleContent,
	CollapsibleTrigger,
} from "@semoss/ui/collapsible";
import { Markdown } from "@semoss/ui/markdown";
import { Separator } from "@semoss/ui/separator";
import { Spinner } from "@semoss/ui/spinner";
import { H1, H2, H3, H4, P } from "@semoss/ui/typography";
import { cn } from "@semoss/ui/utils";

type MarkdownComponents = NonNullable<
	ComponentProps<typeof Markdown>["components"]
>;

const THINKING_MARKDOWN_COMPONENTS: MarkdownComponents = {
	h1: ({ children, ...props }) => (
		<H1 className="text-sm text-inherit" {...props}>
			{children}
		</H1>
	),
	h2: ({ children, ...props }) => (
		<H2 className="mt-2 text-sm text-inherit" {...props}>
			{children}
		</H2>
	),
	h3: ({ children, ...props }) => (
		<H3 className="mt-2 text-sm text-inherit" {...props}>
			{children}
		</H3>
	),
	h4: ({ children, ...props }) => (
		<H4 className="mt-2 text-sm text-inherit" {...props}>
			{children}
		</H4>
	),
	h5: ({ children, ...props }) => (
		<h5
			className="mt-1 scroll-m-20 text-sm font-medium tracking-tight text-inherit"
			{...props}
		>
			{children}
		</h5>
	),
	h6: ({ children, ...props }) => (
		<h6
			className="mt-1 scroll-m-20 text-sm font-medium tracking-tight text-inherit"
			{...props}
		>
			{children}
		</h6>
	),
	p: ({ children, ...props }) => (
		<P className="mt-1 text-sm text-inherit" {...props}>
			{children}
		</P>
	),
	a: ({ children, href, ...props }) => (
		<a
			href={href}
			className="text-foreground text-sm font-medium underline underline-offset-1"
			target="_blank"
			rel="noopener noreferrer"
			{...props}
		>
			{children}
		</a>
	),
	ul: ({ children, ...props }) => (
		<ul
			className="my-1 ms-4 list-disc text-sm text-inherit [&>li]:mt-1"
			{...props}
		>
			{children}
		</ul>
	),
	ol: ({ children, ...props }) => (
		<ol
			className="my-1 ms-4 list-decimal text-sm text-inherit [&>li]:mt-1"
			{...props}
		>
			{children}
		</ol>
	),
	li: ({ children, ...props }) => (
		<li className="text-sm text-inherit" {...props}>
			{children}
		</li>
	),
	blockquote: ({ children, ...props }) => (
		<blockquote
			className="border-border mt-1 border-s-2 ps-3 text-sm text-inherit italic"
			{...props}
		>
			{children}
		</blockquote>
	),
	hr: ({ ...props }) => <Separator className="mt-2 mb-1" {...props} />,
};

export interface ChatReasoningProps {
	/** The reasoning the model wrote, as Markdown. */
	thinking: string;
	/** Whether the model is still reasoning, which shows a spinner beside the label. */
	isStreaming: boolean;
}

/** A reply's reasoning, collapsed under its label so it never displaces the answer. */
export const ChatReasoning = ({
	thinking,
	isStreaming,
}: ChatReasoningProps) => {
	const { t } = useTranslation("transcript");
	const [isOpen, setIsOpen] = useState(false);
	return (
		<Collapsible open={isOpen} onOpenChange={setIsOpen}>
			<CollapsibleTrigger
				render={
					<Button
						variant="ghost"
						size="sm"
						className="text-muted-foreground gap-2"
					/>
				}
			>
				<ChevronRightIcon
					aria-hidden="true"
					className={cn("size-4", isOpen && "rotate-90")}
				/>
				{t("reasoning")}
				{isStreaming && <Spinner />}
			</CollapsibleTrigger>
			<CollapsibleContent className="text-muted-foreground max-h-64 overflow-auto border-s-2 ps-4">
				<Markdown dir="auto" components={THINKING_MARKDOWN_COMPONENTS}>
					{thinking}
				</Markdown>
			</CollapsibleContent>
		</Collapsible>
	);
};
