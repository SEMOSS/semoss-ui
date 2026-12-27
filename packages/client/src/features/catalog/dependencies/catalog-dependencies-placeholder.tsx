import type { ReactElement } from "react";
import { Spinner } from "@semoss/ui/spinner";
import { surfaceVariants } from "@semoss/ui/surface";
import { cn } from "@semoss/ui/utils";

/**
 * The Ontology tab's graph area before its first read: the toolbar's row left
 * empty over the canvas's card, each where the graph area draws it, so the
 * graph appears in place. A read that takes a while shows a spinner.
 */
export const CatalogDependenciesPlaceholder = (): ReactElement => (
	<output
		aria-label="Loading dependencies"
		className="flex h-120 flex-col gap-2 md:h-160"
	>
		<div className="h-8 shrink-0" />
		<div
			className={cn(
				surfaceVariants({ material: "card" }),
				"flex min-h-0 flex-1 items-center justify-center rounded-3xl shadow-none",
			)}
		>
			<div className="fade-in-0 animate-in fill-mode-backwards delay-300 duration-200">
				<Spinner />
			</div>
		</div>
	</output>
);
