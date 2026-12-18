import { observer } from "mobx-react-lite";
import type React from "react";
import { useRoot } from "@/hooks";

/** The theme's footer HTML under the page, with no fill so the scene shows through; nothing without one. */
export const GlobalFooter: React.FC = observer(() => {
	const { root } = useRoot();

	if (!root.theme.html.footer) {
		return null;
	}

	return (
		<footer
			className="text-muted-foreground flex min-h-10 w-full shrink-0 flex-wrap items-center px-4 py-2 text-xs"
			// biome-ignore lint/security/noDangerouslySetInnerHtml: read from theme db we control
			dangerouslySetInnerHTML={{
				__html: root.theme.html.footer,
			}}
		></footer>
	);
});
