import remarkGfm from "remark-gfm";
import remarkParse from "remark-parse";
import { unified } from "unified";

const parser = unified().use(remarkParse).use(remarkGfm);

interface LinkNode {
	type: string;
	children?: readonly LinkNode[];
	position?: { start: { offset?: number }; end: { offset?: number } };
	url?: string;
	identifier?: string;
	value?: string;
	alt?: string | null;
}

/** Read the source ranges of actual Markdown links and their definitions, excluding code. */
export function readMarkdownLinks(markdown: string) {
	const nodes: LinkNode[] = [];
	function visit(node: LinkNode) {
		nodes.push(node);
		node.children?.forEach(visit);
	}
	visit(parser.parse(markdown));
	const definitions = new Map<string, string>();
	for (const node of nodes) {
		if (
			node.type === "definition" &&
			node.identifier &&
			node.url &&
			!definitions.has(node.identifier)
		)
			definitions.set(node.identifier, node.url);
	}
	function label(node: LinkNode): string {
		return (
			node.value ?? node.alt ?? node.children?.map(label).join("") ?? ""
		);
	}
	return nodes.flatMap((node) => {
		const isDefinition = node.type === "definition";
		const isReference =
			node.type === "linkReference" || node.type === "imageReference";
		if (
			!isDefinition &&
			!isReference &&
			node.type !== "link" &&
			node.type !== "image"
		)
			return [];
		const url =
			isReference && node.identifier
				? definitions.get(node.identifier)
				: node.url;
		const from = node.position?.start.offset;
		const to = node.position?.end.offset;
		return url && from !== undefined && to !== undefined
			? [{ url, from, to, label: label(node), isDefinition }]
			: [];
	});
}
