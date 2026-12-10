import { load as parseYaml } from "js-yaml";
import * as React from "react";
import { type Components, default as ReactMarkdown } from "react-markdown";
import rehypeRaw from "rehype-raw";
import remarkGfm from "remark-gfm";
import { Code, CodeContainer } from "@/components/code";
import { Separator } from "@/components/separator";
import { surfaceVariants } from "@/components/surface";
import {
	Table,
	TableBody,
	TableCell,
	TableFooter,
	TableHead,
	TableHeader,
	TableRow,
} from "@/components/table";
import { H1, H2, H3, H4, List, P, Quote } from "@/components/typography";
import { focusRing } from "@/lib/recipes";
import { cn } from "@/lib/utils";

const FRONTMATTER_PATTERN = /^\uFEFF?---\r?\n([\s\S]*?)\r?\n---(?:\r?\n|$)/;

/** A fence's language: react-markdown puts it on `code` as a `language-<lang>` class. */
const fenceLanguage = (className: unknown): string | undefined =>
	typeof className === "string"
		? /language-(\w+)/.exec(className)?.[1]
		: undefined;

/** Links in both variants: underlined at rest, `muted-foreground` on hover, and the focus ring. */
const LINK_CLASS = cn(
	focusRing,
	"text-foreground hover:text-muted-foreground rounded-sm font-medium underline underline-offset-3",
);

const MathMarkdown = React.lazy(() =>
	import("@/components/markdown-math").then((module) => ({
		default: module.MathMarkdown,
	})),
);

/**
 * Heading treatment shared by the `document` variant's `h1` and by
 * {@link MarkdownDocumentTitle}, so a panel title rendered above a document body
 * cannot drift from the body's own top-level heading: 24/32, semibold, tight.
 */
const DOCUMENT_TITLE_CLASS =
	"text-2xl leading-8 font-semibold tracking-tight text-foreground";

/**
 * A heading styled as a document title, matching the top-level heading inside a
 * `<Markdown variant="document">` body. Use it when a panel supplies its own title above the
 * markdown (a help dialog, for example) rather than restating the classes at the call site.
 */
function MarkdownDocumentTitle({
	children,
	className,
	...props
}: React.ComponentProps<"h2">) {
	return (
		<h2
			data-slot="markdown-document-title"
			className={cn(DOCUMENT_TITLE_CLASS, className)}
			{...props}
		>
			{children}
		</h2>
	);
}

/**
 * True while rendering inside a fenced block. react-markdown uses the same
 * `code` element for inline spans and fenced blocks and (since v9) no longer
 * passes an `inline` flag, so the `pre` renderer flags it for the `code` one.
 */
const FencedCodeContext = React.createContext(false);

/** The text `Markdown` draws itself, so a host can translate it. */
interface MarkdownLabels {
	/** The code block's copy button. */
	copy?: string;
	/** The copy button after a successful copy. */
	copied?: string;
	/** The code block's region name when the fence has no language. */
	codeSample?: string;
	/** A language-qualified region name, e.g. `${language} code sample`. */
	languageCodeSample?: (language: string) => string;
	/** The accessible name of a display equation. */
	equation?: string;
}

const DEFAULT_LABELS: Required<MarkdownLabels> = {
	copy: "Copy",
	copied: "Copied",
	codeSample: "Code sample",
	languageCodeSample: (language) => `${language} code sample`,
	equation: "Equation",
};

const MarkdownLabelsContext = React.createContext(DEFAULT_LABELS);

/**
 * Wraps a fenced code block in the board's `card` frame (`rounded-2xl`) with a 32px header bar
 * showing the language and a copy-to-clipboard button. Used by the `document` variant, and by
 * the default one when `copyableCode` is set.
 */
function DocumentCodeBlock({ children }: { children?: React.ReactNode }) {
	const [copied, setCopied] = React.useState(false);
	const labels = React.useContext(MarkdownLabelsContext);

	const { language, code } = React.useMemo(() => {
		let lang: string | undefined;
		let text = "";

		const walk = (child: React.ReactNode) => {
			if (typeof child === "string" || typeof child === "number") {
				text += String(child);
				return;
			}

			if (!React.isValidElement(child)) {
				return;
			}

			const props = child.props as {
				language?: string;
				code?: string;
				className?: string;
				children?: React.ReactNode;
			};

			if (!lang && typeof props.language === "string") {
				lang = props.language;
			}

			if (!lang) {
				lang = fenceLanguage(props.className);
			}

			if (typeof props.code === "string") {
				text += props.code;
				return;
			}

			if (props.children) {
				React.Children.forEach(props.children, walk);
			}
		};

		React.Children.forEach(children, walk);

		return { language: lang, code: text };
	}, [children]);

	const handleCopy = async (event: React.MouseEvent) => {
		event.stopPropagation();
		try {
			await navigator.clipboard.writeText(code);
			setCopied(true);
			setTimeout(() => setCopied(false), 2000);
		} catch {
			// clipboard is unavailable (insecure context, denied permission);
			// leave the button idle rather than surfacing a toast from the kit
		}
	};

	const regionLabel = language
		? labels.languageCodeSample(language)
		: labels.codeSample;

	return (
		<div
			data-slot="markdown-code-block"
			className={cn(
				surfaceVariants({ material: "card" }),
				"my-2 overflow-hidden rounded-2xl",
			)}
		>
			{/* Header bar - language label left, copy button right */}
			<div className="border-border flex h-8 items-center justify-between border-b ps-3 pe-1">
				{language && (
					<span className="text-muted-foreground font-mono text-xs">
						{language}
					</span>
				)}
				<button
					type="button"
					onClick={handleCopy}
					aria-label={`${labels.copy} ${regionLabel.toLowerCase()}`}
					className={cn(
						focusRing,
						"text-foreground hover:bg-accent ms-auto flex h-6 items-center gap-1 rounded-full px-2 text-xs font-medium transition-colors",
					)}
				>
					{/* Announced on change so the confirmation is not visual only */}
					<span aria-live="polite">
						{copied ? labels.copied : labels.copy}
					</span>
				</button>
			</div>

			{/*
			 * A named <section> is an implicit role="region", and the tabIndex is
			 * what makes the horizontal scroller reachable and operable by
			 * keyboard (WCAG 2.1.1) - without it a wide sample can only be panned
			 * with a pointer. noNoninteractiveTabindex is suppressed rather than
			 * obeyed here: its "unsafe fix" of dropping tabIndex would reintroduce
			 * that keyboard trap.
			 */}
			<section
				className={cn(
					focusRing,
					"overflow-x-auto focus-visible:ring-inset",
				)}
				// biome-ignore lint/a11y/noNoninteractiveTabindex: focusable by design so keyboard users can scroll a wide sample
				tabIndex={0}
				aria-label={regionLabel}
			>
				<CodeContainer className="min-w-max rounded-none bg-transparent px-3 py-2.5 whitespace-pre">
					{children}
				</CodeContainer>
			</section>
		</div>
	);
}

/**
 * Renders markdown `code`, distinguishing a fenced block from an inline span.
 *
 * A top-level component rather than an inline arrow in the component map so the
 * `useContext` call sits at the top level of a real component, which is both the
 * hook contract and what `useHookAtTopLevel` checks for.
 */
function DocumentCode({
	children,
	className,
	...props
}: React.ComponentProps<"code">) {
	const isFenced = React.useContext(FencedCodeContext);
	const language = fenceLanguage(className);

	// A fenced block goes back to Code so Shiki highlights it and
	// DocumentCodeBlock can read the code off the rendered element. Only
	// genuinely inline code gets the chip - a chip's horizontal padding would
	// otherwise indent the first line of every block, since an inline box only
	// pads where it starts.
	if (isFenced) {
		return (
			<Code
				code={String(children)}
				language={
					language as React.ComponentProps<typeof Code>["language"]
				}
				{...props}
			/>
		);
	}

	// The board's inline code: 12px mono on `muted`, `rounded-md` (6px).
	return (
		<code className="bg-muted text-foreground rounded-md px-1.5 py-0.5 font-mono text-xs">
			{children}
		</code>
	);
}

/**
 * Fenced code blocks with the language and a Copy button for the default
 * variant. Its own `code` renderer still draws the block, which
 * DocumentCodeBlock reads the language and text from.
 */
const copyableCodeComponents: Partial<Components> = {
	pre: ({ children }) => <DocumentCodeBlock>{children}</DocumentCodeBlock>,
};

function isPrimitive(value: unknown): value is string | number | boolean {
	const type = typeof value;
	return type === "string" || type === "number" || type === "boolean";
}

function isObject(value: unknown): value is Record<string, unknown> {
	return Boolean(value) && typeof value === "object" && !Array.isArray(value);
}

function toCodeString(value: unknown): string {
	return JSON.stringify(value, null, 2) || String(value);
}

/**
 * One frontmatter value: a primitive or a list of them as text, `null` and empty containers as a
 * muted literal, anything else as highlighted JSON.
 */
function renderFrontmatterValue(value: unknown): React.ReactNode {
	if (isPrimitive(value)) {
		return String(value);
	}

	if (value === null) {
		return <span className="text-muted-foreground">null</span>;
	}

	if (Array.isArray(value)) {
		if (value.length === 0) {
			return <span className="text-muted-foreground">[]</span>;
		}

		if (value.every((item) => isPrimitive(item))) {
			return value.join(", ");
		}
	} else if (isObject(value) && Object.keys(value).length === 0) {
		return <span className="text-muted-foreground">{"{}"}</span>;
	}

	return (
		<CodeContainer className="mt-0 p-2">
			<Code code={toCodeString(value)} language="json" />
		</CodeContainer>
	);
}

/** Props for `Markdown`: the source text, a preset, and rendering overrides. */
interface MarkdownProps extends React.HTMLAttributes<HTMLDivElement> {
	/** Markdown content to render */
	children: string | null | undefined;
	/** Custom components to override default rendering */
	components?: Partial<Components>;
	/**
	 * Rendering preset.
	 *
	 * - `default` - tuned for chat replies and inline snippets.
	 * - `document` - long-form pages such as guides and reference files:
	 *   underlined section headings, chip-styled inline code, and fenced
	 *   blocks with a language bar and copy button.
	 *
	 * `components` still wins over whichever preset is active, so a caller can
	 * override a single element without restating the rest.
	 */
	variant?: "default" | "document";
	/** Render LaTeX math ($, $$, \\(…\\), \\[…\\]); opt in for mathematical content. */
	math?: boolean;
	/**
	 * Give fenced code blocks the `document` variant's header, with the
	 * language and a Copy button, without the rest of its styling. The
	 * `document` variant always has it.
	 */
	copyableCode?: boolean;
	/** Replacement text for what Markdown draws itself (code block buttons, equation name); English by default. */
	labels?: MarkdownLabels;
	/** Override URL transformation (e.g. to allow custom protocols through sanitization) */
	urlTransform?: (url: string) => string | null | undefined;
}

/**
 * Renders markdown (GFM, raw HTML, optional math and frontmatter) with the kit's own parts:
 * fenced code through `Code`, tables through `Table`, so chat and documents share one look and
 * carry no ad-hoc colours.
 */
function Markdown({
	children,
	components,
	variant = "default",
	math = false,
	copyableCode = false,
	labels: labelsProp,
	className,
	urlTransform,
	...props
}: MarkdownProps) {
	const labels = React.useMemo(
		() => ({ ...DEFAULT_LABELS, ...labelsProp }),
		[labelsProp],
	);
	const defaultComponents: Components = React.useMemo(
		() => ({
			// Chat scale: the top heading is the H3 role and the rest step down, so a reply
			// never outsizes the thread around it.
			h1: ({ children, ...props }) => (
				<H1 className="mt-5 text-xl leading-7" {...props}>
					{children}
				</H1>
			),
			h2: ({ children, ...props }) => (
				<H2 className="mt-4 text-lg leading-7 font-medium" {...props}>
					{children}
				</H2>
			),
			h3: ({ children, ...props }) => (
				<H3 className="mt-3 text-base leading-6 font-medium" {...props}>
					{children}
				</H3>
			),
			h4: ({ children, ...props }) => (
				<H4 className="mt-3 text-sm leading-6" {...props}>
					{children}
				</H4>
			),
			h5: ({ children, ...props }) => (
				<h5 className="mt-3 scroll-m-20 text-sm font-medium" {...props}>
					{children}
				</h5>
			),
			h6: ({ children, ...props }) => (
				<h6
					className="text-muted-foreground mt-3 scroll-m-20 text-sm font-medium"
					{...props}
				>
					{children}
				</h6>
			),
			p: ({ children, ...props }) => (
				<P className="mt-2.5 text-sm leading-6" {...props}>
					{children}
				</P>
			),
			a: ({ children, href, ...props }) => (
				<a
					href={href}
					className={LINK_CLASS}
					target="_blank"
					rel="noopener noreferrer"
					{...props}
				>
					{children}
				</a>
			),
			ul: ({ children, ...props }) => (
				<List
					className="marker:text-muted-foreground my-0 ms-0 mt-2.5 gap-0 ps-5"
					{...props}
				>
					{children}
				</List>
			),
			ol: ({ children, ...props }) => (
				<ol
					className="marker:text-muted-foreground mt-2.5 list-decimal ps-5"
					{...props}
				>
					{children}
				</ol>
			),
			li: ({ children, ...props }) => <li {...props}>{children}</li>,
			blockquote: ({ children, ...props }) => (
				<Quote
					className="text-muted-foreground ms-0 mt-2.5 ps-3"
					{...props}
				>
					{children}
				</Quote>
			),
			hr: ({ ...props }) => <Separator className="my-4" {...props} />,
			// The board's markdown table: 12px text on `border` rules, no card frame.
			table: ({ ...props }) => (
				<div className="mt-2.5 overflow-hidden text-xs">
					<Table {...props} />
				</div>
			),
			thead: ({ ...props }) => <TableHeader {...props} />,
			tbody: ({ ...props }) => <TableBody {...props} />,
			tfoot: ({ ...props }) => <TableFooter {...props} />,
			tr: ({ ...props }) => <TableRow {...props} />,
			// GFM only emits header cells in thead, so every th is a column
			// header. Without scope a screen reader cannot associate a data
			// cell with its heading (WCAG 1.3.1).
			th: ({ ...props }) => <TableHead scope="col" {...props} />,
			td: ({ ...props }) => <TableCell {...props} />,
			pre: ({ ...props }) => <CodeContainer {...props} />,
			code: ({ children, className, ...props }) => {
				const language = fenceLanguage(className);
				const code = children as string;

				if (language) {
					return (
						<Code
							code={code}
							language={
								language as React.ComponentProps<
									typeof Code
								>["language"]
							}
							{...props}
						/>
					);
				}

				// Inline code: the board's 12px mono on `muted`, `rounded-md` (6px).
				return (
					<Code
						code={code}
						className="bg-muted w-auto rounded-md px-1.5 py-0.5"
						{...props}
					/>
				);
			},
			// Fall back to an empty alt rather than leaving the attribute off:
			// a missing alt makes assistive tech announce the file name, while
			// alt="" correctly marks the image decorative (WCAG 1.1.1).
			img: ({ src, alt, ...props }) => (
				<img src={src} alt={alt ?? ""} {...props} />
			),
		}),
		[],
	);

	/**
	 * Long-form document styling: a hairline rule under each section heading,
	 * chip-styled inline code, fenced blocks with a language bar and copy button,
	 * and tighter vertical rhythm than the default (which is tuned for chat and
	 * inline snippets). Only the elements that differ are listed; everything else
	 * falls through to `defaultComponents`.
	 */
	const documentComponents: Partial<Components> = React.useMemo(
		() => ({
			pre: ({ children }) => (
				<FencedCodeContext.Provider value={true}>
					<DocumentCodeBlock>{children}</DocumentCodeBlock>
				</FencedCodeContext.Provider>
			),
			code: DocumentCode,
			p: ({ children }) => (
				<p className="text-foreground my-2.5 text-sm leading-6">
					{children}
				</p>
			),
			// Sizes come off the shared scale in globals.css rather than
			// arbitrary rem values, so document headings stay in step with the
			// rest of the system.
			h1: ({ children }) => (
				<h1 className={cn("mb-4", DOCUMENT_TITLE_CLASS)}>{children}</h1>
			),
			h2: ({ children }) => (
				<h2 className="text-foreground mt-6 mb-2 text-xl leading-7 font-semibold tracking-tight">
					{children}
				</h2>
			),
			h3: ({ children }) => (
				<h3 className="text-foreground mt-5 mb-1.5 text-base leading-6 font-medium">
					{children}
				</h3>
			),
			h4: ({ children }) => (
				<h4 className="text-foreground mt-4 mb-1.5 text-sm leading-6 font-medium">
					{children}
				</h4>
			),
			ul: ({ children }) => (
				<ul className="text-foreground marker:text-muted-foreground my-2.5 list-disc ps-5">
					{children}
				</ul>
			),
			// start carries on the numbering of a list that a paragraph split
			ol: ({ children, start }) => (
				<ol
					start={start}
					className="text-foreground marker:text-muted-foreground my-2.5 list-decimal ps-5"
				>
					{children}
				</ol>
			),
			li: ({ children }) => <li className="my-1">{children}</li>,
			blockquote: ({ children }) => (
				<blockquote className="border-border text-muted-foreground my-2.5 border-s-2 ps-3">
					{children}
				</blockquote>
			),
			hr: () => <hr className="border-border my-6 border-t" />,
			// Underlined at rest, not only on hover: a link distinguished from
			// body text by color alone fails WCAG 1.4.1, and hover is not
			// available to keyboard or touch users.
			a: ({ children, href }) => (
				<a
					href={href}
					target="_blank"
					rel="noopener noreferrer"
					className={LINK_CLASS}
				>
					{children}
				</a>
			),
		}),
		[],
	);

	const mergedComponents = React.useMemo(() => {
		return {
			...defaultComponents,
			...(copyableCode ? copyableCodeComponents : {}),
			...(variant === "document" ? documentComponents : {}),
			...(components || {}),
		};
	}, [
		defaultComponents,
		documentComponents,
		variant,
		copyableCode,
		components,
	]);

	const { content, frontmatter } = React.useMemo(() => {
		if (!children) {
			return {
				content: children || "",
				frontmatter: null,
			};
		}

		const match = FRONTMATTER_PATTERN.exec(children);
		if (!match) {
			return {
				content: children,
				frontmatter: null,
			};
		}

		const frontmatterText = match[1];
		const markdownContent = children.slice(match[0].length);

		try {
			const parsed = parseYaml(frontmatterText);
			if (isObject(parsed)) {
				return {
					content: markdownContent,
					frontmatter: {
						kind: "parsed",
						value: parsed,
					},
				};
			}
		} catch {
			return {
				content: markdownContent,
				frontmatter: {
					kind: "raw",
					value: frontmatterText,
				},
			};
		}

		return {
			content: markdownContent,
			frontmatter: null,
		};
	}, [children]);

	if (!children) {
		return null;
	}

	const plainContent = (
		<ReactMarkdown
			remarkPlugins={[remarkGfm]}
			rehypePlugins={[rehypeRaw]}
			components={mergedComponents}
			urlTransform={urlTransform}
		>
			{content}
		</ReactMarkdown>
	);

	return (
		<MarkdownLabelsContext.Provider value={labels}>
			<div
				data-slot="markdown"
				className={cn(
					"text-sm leading-6 [&>*:first-child]:mt-0 [&>*:last-child]:mb-0",
					math &&
						"max-w-full min-w-0 [&_.katex-error]:font-mono [&_.katex-error]:text-xs",
					className,
				)}
				{...props}
			>
				{frontmatter &&
					frontmatter.kind === "raw" &&
					frontmatter.value && (
						<section className="mt-2 mb-6">
							<CodeContainer className="overflow-hidden">
								<Code
									code={String(frontmatter.value)}
									language="yaml"
								/>
							</CodeContainer>
						</section>
					)}
				{frontmatter &&
					frontmatter.kind === "parsed" &&
					Object.entries(frontmatter.value).length > 0 && (
						<section className="mt-2 mb-6">
							<div className="overflow-hidden text-xs">
								<Table>
									<TableBody>
										{Object.entries(frontmatter.value).map(
											([key, value]) => {
												return (
													<TableRow key={key}>
														<TableCell
															className="max-w-48 truncate align-top font-medium"
															title={String(key)}
														>
															{key}
														</TableCell>
														<TableCell className="align-top whitespace-normal">
															{renderFrontmatterValue(
																value,
															)}
														</TableCell>
													</TableRow>
												);
											},
										)}
									</TableBody>
								</Table>
							</div>
						</section>
					)}

				{content &&
					(math ? (
						<React.Suspense fallback={plainContent}>
							<MathMarkdown
								components={mergedComponents}
								equationLabel={labels.equation}
								urlTransform={urlTransform}
							>
								{content}
							</MathMarkdown>
						</React.Suspense>
					) : (
						plainContent
					))}
			</div>
		</MarkdownLabelsContext.Provider>
	);
}

export type { MarkdownLabels, MarkdownProps };
export { Markdown, MarkdownDocumentTitle };
