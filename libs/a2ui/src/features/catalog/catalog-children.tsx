import type { ResolvedChildRef } from "@a2ui/web_core/v1_0";
import { Fragment, type ReactNode } from "react";

/** A child as the binder resolves it: a component id, or an id with its template data scope. */
export type A2uiChildRef = string | ResolvedChildRef;

/** What a component passes to render its children, from `A2uiComponentProps`. */
export type A2uiBuildChild = (id: string, basePath?: string) => ReactNode;

/** Renders one resolved child; an empty reference renders nothing. */
export function renderChild(
	buildChild: A2uiBuildChild,
	child: A2uiChildRef | undefined,
): ReactNode {
	if (child === undefined) {
		return null;
	}
	if (typeof child === "string") {
		return <Fragment key={child}>{buildChild(child)}</Fragment>;
	}
	return (
		<Fragment key={`${child.id}:${child.basePath}`}>
			{buildChild(child.id, child.basePath)}
		</Fragment>
	);
}

/** Renders a resolved child list in order. */
export function renderChildren(
	buildChild: A2uiBuildChild,
	children: readonly A2uiChildRef[] | undefined,
): ReactNode {
	return children?.map((child) => renderChild(buildChild, child));
}

/** A stable list key for a child reference. */
export function childKey(child: A2uiChildRef): string {
	return typeof child === "string" ? child : `${child.id}:${child.basePath}`;
}
