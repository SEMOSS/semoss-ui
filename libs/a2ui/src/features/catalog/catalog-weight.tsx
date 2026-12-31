import type { FC, ReactNode } from "react";

/** The part of a catalog component's props the weight wrapper reads. */
interface WeightedProps {
	props: { weight?: number };
}

/**
 * Gives a component its spec `weight`: its share of the free space in a `Row` or `Column`,
 * like CSS `flex-grow`. Without a weight the component renders as it is, with no wrapper, so
 * the common case adds no element.
 */
function CatalogWeight({
	weight,
	children,
}: {
	weight: number | undefined;
	children: ReactNode;
}) {
	if (weight === undefined) {
		return children;
	}
	return (
		<div className="min-w-0" style={{ flexGrow: weight }}>
			{children}
		</div>
	);
}

/** Wraps a catalog component so its `weight` prop applies. */
export function withWeight<P extends WeightedProps>(Component: FC<P>): FC<P> {
	function Weighted(props: P) {
		return (
			<CatalogWeight weight={props.props.weight}>
				<Component {...props} />
			</CatalogWeight>
		);
	}
	Weighted.displayName = `Weighted(${Component.displayName ?? Component.name})`;
	return Weighted;
}
