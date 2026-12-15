import { useEffect } from "react";

// These controls have no host hide option in ooxml-ui 2.1. Keep the version-specific
// CSS here, scoped to this viewer; never change a document or the vendor's state.
const chromeStyles = (tag: string): string => {
	if (tag === "pptx-ui-title-bar") {
		return `:host { --office-title-bar-height: 36px; --office-font-size-xs: 12px; --office-font-size-sm: 13px; }
		.autosave, .autosave + .sep,
		.autosave:has([disabled]) ~ .file :is(.dot, .status) { display: none !important; }`;
	}
	if (tag === "office-ui-ribbon-actions") {
		return `::part(mode-select), .mode-select { box-sizing: border-box; min-height: 32px; line-height: normal; padding-block: 0; }
		.mode { min-height: 32px; align-items: center; }`;
	}
	if (tag === "docx-editor" || tag === "xlsx-editor") {
		return `:host { line-height: 1.4; --office-ribbon-group-height: 88px; --office-ribbon-caption-line-height: 14px; }
		${
			tag === "xlsx-editor"
				? `button[data-menu-commands~="insert.screenshot"] > svg:first-child {
			background: currentColor;
			mask: url("data:image/svg+xml,%3Csvg xmlns='http://www.w3.org/2000/svg' viewBox='0 0 24 24'%3E%3Cpath fill='none' stroke='black' stroke-width='1.7' d='M3 4h18v13H3zM8 21h8M12 17v4M8 8H6v3M16 13h2v-3'/%3E%3C/svg%3E") center / contain no-repeat;
		}`
				: ""
		}`;
	}
	return "";
};

/** Apply scoped chrome-only fixes to native Office controls, including late-mounted ribbon tabs. */
export const useOfficeViewerStyles = (element: HTMLElement | null): void => {
	useEffect(() => {
		if (!element) return;
		const observed = new Set<ShadowRoot>();
		const styles: HTMLStyleElement[] = [];
		const discover = (node: Node) => {
			if (!(node instanceof Element || node instanceof ShadowRoot))
				return;
			const elements =
				node instanceof Element
					? [node, ...node.querySelectorAll("*")]
					: [...node.querySelectorAll("*")];
			for (const host of elements) {
				const root = host.shadowRoot;
				if (!root || observed.has(root)) continue;
				observed.add(root);
				const css = chromeStyles(host.localName);
				if (css) {
					const style = host.ownerDocument.createElement("style");
					style.textContent = css;
					root.append(style);
					styles.push(style);
				}
				observer.observe(root, { childList: true, subtree: true });
				discover(root);
			}
		};
		const observer = new MutationObserver((records) => {
			for (const record of records)
				for (const node of record.addedNodes) discover(node);
		});
		observer.observe(element, { childList: true, subtree: true });
		discover(element);
		return () => {
			observer.disconnect();
			for (const style of styles) style.remove();
		};
	}, [element]);
};
