import { type ComponentProps, createContext, useContext } from "react";
import ReactMarkdown, { type ExtraProps } from "react-markdown";
import rehypeKatex from "rehype-katex";
import rehypeRaw from "rehype-raw";
import remarkGfm from "remark-gfm";
import remarkMath from "remark-math";
import { focusRing } from "@/lib/recipes";
import { remarkLatexMath } from "@/lib/remark-latex-math";
import { cn } from "@/lib/utils";

const EquationLabelContext = createContext("Equation");

/** Keep wide display equations inside a keyboard-scrollable region with the focus ring. */
function MathSpan({
	className,
	node: _node,
	...props
}: ComponentProps<"span"> & ExtraProps) {
	const equationLabel = useContext(EquationLabelContext);
	if (!className?.split(" ").includes("katex-display")) {
		return <span className={className} {...props} />;
	}

	return (
		// biome-ignore lint/a11y/useSemanticElements: equations may be inside a paragraph, where section would be invalid HTML
		<span
			data-slot="math-equation"
			role="region"
			aria-label={equationLabel}
			// biome-ignore lint/a11y/noNoninteractiveTabindex: keyboard users must be able to scroll a wide equation
			tabIndex={0}
			className={cn(
				focusRing,
				"block max-w-full overflow-x-auto overflow-y-hidden rounded-lg px-2 py-1.5",
			)}
		>
			<span className={cn("min-w-max", className)} {...props} />
		</span>
	);
}

type MathMarkdownProps = Pick<
	ComponentProps<typeof ReactMarkdown>,
	"children" | "components" | "urlTransform"
> & {
	/** The accessible name of a display equation; defaults to "Equation". */
	equationLabel?: string;
};

/**
 * Optional Markdown math pipeline (KaTeX), loaded only by math-enabled consumers. Invalid LaTeX
 * stays readable in `destructive`.
 */
export function MathMarkdown({
	components,
	equationLabel,
	...props
}: MathMarkdownProps) {
	return (
		<EquationLabelContext.Provider value={equationLabel ?? "Equation"}>
			<ReactMarkdown
				remarkPlugins={[remarkGfm, remarkMath, remarkLatexMath]}
				rehypePlugins={[
					rehypeRaw,
					[
						rehypeKatex,
						{
							output: "htmlAndMathml",
							trust: false,
							maxSize: 10,
							maxExpand: 1000,
							errorColor: "var(--destructive)",
						},
					],
				]}
				components={{ span: MathSpan, ...components }}
				{...props}
			/>
		</EquationLabelContext.Provider>
	);
}
