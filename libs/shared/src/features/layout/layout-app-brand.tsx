import type { ReactNode } from "react";

/** Props for {@link LayoutAppBrand}. */
export interface LayoutAppBrandProps {
	/** The app or theme name; a node when the name carries a mark of its own, as D.Work's dot. */
	name: ReactNode;
	/** The logo image URL; omitted, only the name shows. */
	logo?: string;
	/** Hide the name below `sm`, as the top bar does. */
	compact?: boolean;
}

/** The logo and name, as the top bar and the drawer's brand row both show them. */
export function LayoutAppBrand({ name, logo, compact }: LayoutAppBrandProps) {
	return (
		<div
			data-slot="layout-app-brand"
			className="text-foreground flex max-w-full min-w-0 flex-1 items-center gap-2"
		>
			{logo ? <img alt="" src={logo} className="h-5 w-auto" /> : null}
			<span
				className={
					compact
						? "hidden truncate text-base font-semibold sm:block"
						: "truncate text-base font-semibold"
				}
			>
				{name}
			</span>
		</div>
	);
}
