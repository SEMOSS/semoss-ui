import { H2, P } from "@semoss/ui/typography";

interface CatalogLayoutProps {
	/** Main title for the catalog page */
	title: React.ReactNode;
	/** Optional description text */
	description?: string;
	/** Action to show in the header */
	headerActions?: React.ReactNode;
	/** Search bar content */
	searchBar: React.ReactNode;
	/** Tabs content */
	tabs?: React.ReactNode;
	/** Main content area */
	children: React.ReactNode;
	/** Filter box content - if provided, shows the filter box */
	filterBox?: React.ReactNode;
}

/**
 * The catalog page body, per the board: a title row holding the `H2` and the header actions (the
 * primary Add button), a 14px muted description (`max-w-244`, 976px), the toolbar row (search,
 * sort, and view controls), then a `gap-5` body. With a filter box the body is
 * `grid-cols-[320px_minmax(0,1fr)]` (filters beside the list); the list section stacks its tabs
 * and rows at `gap-2.5`. Shared by every catalog, so one change covers them all.
 */
export const CatalogLayout = ({
	title,
	description,
	headerActions = null,
	searchBar,
	tabs,
	children,
	filterBox,
}: CatalogLayoutProps) => {
	return (
		<div className="flex flex-col gap-5">
			<header className="flex flex-col gap-2">
				<div className="flex flex-wrap items-center justify-between gap-3">
					<H2>{title}</H2>
					{headerActions}
				</div>
				{description && (
					<P className="text-muted-foreground max-w-244">
						{description}
					</P>
				)}
			</header>
			<div className="flex w-full min-w-0">{searchBar}</div>
			<div
				className={
					filterBox
						? "grid grid-cols-1 gap-5 md:grid-cols-[320px_minmax(0,1fr)]"
						: "flex flex-col"
				}
			>
				{filterBox && (
					<div className="md:sticky md:top-4 md:self-start">
						{filterBox}
					</div>
				)}
				<section className="flex min-w-0 flex-1 flex-col gap-2.5">
					{tabs}
					{children}
				</section>
			</div>
		</div>
	);
};
