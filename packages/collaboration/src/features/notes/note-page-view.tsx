import { type ComponentPropsWithoutRef, useMemo, useRef } from "react";
import { Markdown } from "@semoss/ui/markdown";
import { toast } from "@semoss/ui/toast";
import {
	binaryResourcePath,
	descriptorPathFor,
	isExternalLink,
	resolveWikiLink,
} from "./wiki-links";
import { WikiSourceViewer } from "./wiki-source-viewer";

function stripFrontmatter(markdown: string): string {
	const match = /^---\r?\n[\s\S]*?\r?\n---\r?\n*/.exec(markdown);
	return match ? markdown.slice(match[0].length) : markdown;
}

// GFM gives repeated citations distinct IDs, which can recur in another open note.
function jumpToReference(body: HTMLDivElement | null, fragment: string) {
	if (!body || !fragment) return;
	const find = (key: string) =>
		body.querySelector<HTMLElement>(`#${CSS.escape(key)}`);
	let anchor = find(fragment);
	if (!anchor) {
		try {
			anchor = find(decodeURIComponent(fragment));
		} catch {
			// Treat malformed fragments like any other missing reference.
		}
	}
	if (!anchor) {
		toast.add({
			type: "error",
			title: "That reference is missing from this note.",
		});
		return;
	}
	if (anchor.tabIndex < 0) anchor.tabIndex = -1;
	anchor.focus({ preventScroll: true });
	anchor.scrollIntoView({ block: "center" });
}

interface NotePageViewProps {
	/** The whole page, frontmatter included. */
	content: string;
	/** Where the page lives in the wiki, so its relative links resolve. */
	path: string;
	title?: string;
	/** Every page in the wiki, so a link only opens one that exists. */
	knownPaths: ReadonlySet<string>;
	onOpenPath: (path: string) => void;
}

/** A note as the owner reads it: its captured file when it stands for one, and its text with links that open other notes. */
export function NotePageView({
	content,
	path,
	title,
	knownPaths,
	onOpenPath,
}: NotePageViewProps) {
	const body = useRef<HTMLDivElement>(null);
	// links in a page open the page they name here, not an address on this site
	const components = useMemo(
		() => ({
			a: ({
				href,
				id,
				"aria-label": label,
				"aria-describedby": describedBy,
				children,
			}: ComponentPropsWithoutRef<"a">) => {
				const className =
					"font-medium text-primary underline underline-offset-4";
				if (isExternalLink(href)) {
					return (
						<a
							href={href}
							target="_blank"
							rel="noopener noreferrer"
							className={className}
						>
							{children}
						</a>
					);
				}
				return (
					<a
						href={href}
						className={className}
						id={id}
						aria-label={label}
						aria-describedby={describedBy}
						onClick={(event) => {
							event.preventDefault();
							if (href?.startsWith("#")) {
								jumpToReference(body.current, href.slice(1));
								return;
							}
							const target = resolveWikiLink(href, path);
							const page =
								target && knownPaths.has(target)
									? target
									: target &&
											knownPaths.has(
												descriptorPathFor(target),
											)
										? descriptorPathFor(target)
										: null;
							if (page) onOpenPath(page);
							else
								toast.add({
									type: "error",
									title: "That page is not in your notes.",
								});
						}}
					>
						{children}
					</a>
				);
			},
		}),
		[path, knownPaths, onOpenPath],
	);
	const sourceFile = binaryResourcePath(content);
	return (
		<div className="space-y-4">
			{sourceFile && (
				<WikiSourceViewer
					key={sourceFile}
					path={sourceFile}
					name={title || sourceFile}
				/>
			)}
			<div
				ref={body}
				className="prose prose-sm dark:prose-invert max-w-none overflow-x-auto"
			>
				<Markdown components={components}>
					{stripFrontmatter(content)}
				</Markdown>
			</div>
		</div>
	);
}
