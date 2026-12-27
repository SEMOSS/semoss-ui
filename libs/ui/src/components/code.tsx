import { createCssVariablesTheme, createHighlighterCore } from "@shikijs/core";
import { createJavaScriptRegexEngine } from "@shikijs/engine-javascript";
import shikiLangBash from "@shikijs/langs/bash";
import shikiLangCSS from "@shikijs/langs/css";
import shikiLangCSV from "@shikijs/langs/csv";
import shikiLangHTML from "@shikijs/langs/html";
import shikiLangJava from "@shikijs/langs/java";
import shikiLangJavascript from "@shikijs/langs/javascript";
import shikiLangJSON from "@shikijs/langs/json";
import shikiLangJSX from "@shikijs/langs/jsx";
import shikiLangMarkdown from "@shikijs/langs/markdown";
import shikiLangPython from "@shikijs/langs/python";
import shikiLangSH from "@shikijs/langs/sh";
import shikiLangTSV from "@shikijs/langs/tsv";
import shikiLangTSX from "@shikijs/langs/tsx";
import shikiLangTypescript from "@shikijs/langs/typescript";
import shikiLangXML from "@shikijs/langs/xml";
import shikiLangYAML from "@shikijs/langs/yaml";
import shikiLangYML from "@shikijs/langs/yml";
import type * as React from "react";
import { type JSX, useEffect, useState } from "react";
import { CODE_SHIKI_VARIABLES, CODE_THEME_NAME } from "@/lib/code-theme";
import { cn } from "@/lib/utils";

// Every colour comes from the shared code theme, so Shiki output matches CodeEditor's Monaco
// theme and repaints with the light/dark class without re-highlighting.
const semossShikiTheme = createCssVariablesTheme({
	name: CODE_THEME_NAME,
	variableDefaults: CODE_SHIKI_VARIABLES,
});

// Create a singleton highlighter instance
let highlighterInstance: Awaited<
	ReturnType<typeof createHighlighterCore>
> | null = null;
const HIGHLIGHTED_HTML_CACHE_LIMIT = 200;
const highlightedHtmlCache = new Map<string, string>();

const cacheHighlightedHtml = (cacheKey: string, html: string) => {
	if (highlightedHtmlCache.size >= HIGHLIGHTED_HTML_CACHE_LIMIT) {
		const oldestCacheKey = highlightedHtmlCache.keys().next().value;
		if (oldestCacheKey) {
			highlightedHtmlCache.delete(oldestCacheKey);
		}
	}

	highlightedHtmlCache.set(cacheKey, html);
};

const getHighlighter = async () => {
	if (highlighterInstance) {
		return highlighterInstance;
	}

	highlighterInstance = await createHighlighterCore({
		themes: [semossShikiTheme],
		langs: [
			shikiLangTypescript,
			shikiLangJavascript,
			shikiLangHTML,
			shikiLangCSS,
			shikiLangPython,
			shikiLangJSON,
			shikiLangJava,
			shikiLangJSX,
			shikiLangTSX,
			shikiLangMarkdown,
			shikiLangXML,
			shikiLangYAML,
			shikiLangYML,
			shikiLangSH,
			shikiLangBash,
			shikiLangCSV,
			shikiLangTSV,
		],
		engine: createJavaScriptRegexEngine(),
	});

	return highlighterInstance;
};

/**
 * The `<pre>` body around `Code`: a `muted` block, `rounded-xl`, `text-xs` mono at 20px lines,
 * wrapping long lines. It is the opaque inner layer; a framed block with a header and copy button
 * is `CodeBlock`.
 */
function CodeContainer({
	className,
	...props
}: React.ComponentProps<"pre">): JSX.Element {
	return (
		<pre
			data-slot="code-container"
			className={cn(
				"bg-muted rounded-xl px-3 py-2 font-mono text-xs leading-5 whitespace-pre-wrap [&_code]:bg-transparent",
				className,
			)}
			{...props}
		/>
	);
}

/** Props for `Code`: the source text and its language for Shiki. */
interface CodeProps extends Omit<React.ComponentProps<"code">, "children"> {
	/** Code to render as code */
	code: string;

	/** Format of the code to render */
	language?:
		| "text"
		| "txt"
		| "jsx"
		| "tsx"
		| "javascript"
		| "js"
		| "typescript"
		| "ts"
		| "html"
		| "css"
		| "python"
		| "py"
		| "json"
		| "java"
		| "markdown"
		| "md"
		| "yaml"
		| "yml"
		| "xml"
		| "sh"
		| "bash"
		| "csv"
		| "tsv"
		| null;
}

/**
 * Syntax-highlighted code through one shared Shiki highlighter whose theme reads the `chart-*`
 * tokens, so light and dark need no second pass. Renders plain text until highlighting finishes,
 * and caches results so re-renders of chat history stay cheap.
 */
function Code({ code, language, className, ...props }: CodeProps): JSX.Element {
	const [highlightedHtml, setHighlightedHTML] = useState<string>("");

	useEffect(() => {
		let isMounted = true;

		const highlight = async () => {
			if (!language) {
				setHighlightedHTML("");
				return;
			}

			const cacheKey = `${language}:${code}`;
			const cachedHtml = highlightedHtmlCache.get(cacheKey);

			if (cachedHtml) {
				setHighlightedHTML(cachedHtml);
				return;
			}

			const highlighter = await getHighlighter();

			// A fence language outside the loaded set stays plain text rather than throwing.
			if (!highlighter.getLoadedLanguages().includes(language)) {
				if (isMounted) {
					setHighlightedHTML("");
				}
				return;
			}

			const html = highlighter.codeToHtml(code, {
				theme: CODE_THEME_NAME,
				lang: language,
				structure: "inline",
			});

			cacheHighlightedHtml(cacheKey, html);

			if (isMounted) {
				setHighlightedHTML(html);
			}
		};

		highlight();

		return () => {
			isMounted = false;
		};
	}, [code, language]);

	if (!highlightedHtml) {
		return (
			<code
				data-slot="code"
				className={cn("w-full font-mono text-xs", className)}
				{...props}
			>
				{code}
			</code>
		);
	}

	return (
		<code
			data-slot="code"
			className={cn("w-full font-mono text-xs", className)}
			// biome-ignore lint/security/noDangerouslySetInnerHtml: Intended
			dangerouslySetInnerHTML={{ __html: highlightedHtml }}
			{...props}
		/>
	);
}

export { Code, CodeContainer };
