import {
	ChevronLeft,
	ChevronRight,
	ChevronsLeft,
	ChevronsRight,
} from "lucide-react";
import { Button } from "@semoss/ui/button";
import { PaginationPageSize } from "@semoss/ui/pagination";
import { cn } from "@semoss/ui/utils";

/** Page sizes offered when a table does not choose its own */
const DEFAULT_ROWS_PER_PAGE_OPTIONS = [50, 100, 200];

interface TablePaginationProps {
	/** The first row on the page, counting from 1, or 0 when there are none */
	startRow: number;
	/** The last row on the page */
	endRow: number;
	/** How many rows there are in all */
	totalCount: number;
	/** The page shown, counting from 0 */
	page: number;
	/** How many pages there are */
	totalPages: number;
	/** Rows per page */
	rowsPerPage: number;
	/** Called with the page to show, counting from 0 */
	onPageChange: (page: number) => void;
	/** Called with the new page size */
	onRowsPerPageChange: (rowsPerPage: number) => void;
	/** Page sizes to offer */
	rowsPerPageOptions?: number[];
	/** Disables the controls, such as while a page loads */
	disabled?: boolean;
	/** Classes for the footer */
	className?: string;
}

/**
 * The footer under a paged table: the kit's `PaginationPageSize`, which rows are shown, and
 * buttons to move between pages, in the board's `text-xs muted-foreground`.
 */
export const TablePagination = ({
	startRow,
	endRow,
	totalCount,
	page,
	totalPages,
	rowsPerPage,
	onPageChange,
	onRowsPerPageChange,
	rowsPerPageOptions = DEFAULT_ROWS_PER_PAGE_OPTIONS,
	disabled = false,
	className,
}: TablePaginationProps) => {
	const isFirstPage = page <= 0;
	const isLastPage = page >= totalPages - 1;

	return (
		<div
			className={cn(
				"text-muted-foreground flex flex-wrap items-center justify-between gap-3 text-xs",
				className,
			)}
		>
			{/* the page size reads like the outline page buttons beside it, clear over the card, and is named for screen readers only */}
			<PaginationPageSize
				className="[&_[data-slot=select-trigger]]:border-border [&_[data-slot=select-trigger]]:hover:bg-accent [&_[data-slot=select-trigger]]:backdrop-filter-none gap-0 [&_[data-slot=select-trigger]]:h-7 [&_[data-slot=select-trigger]]:bg-transparent [&_[data-slot=select-trigger]]:shadow-none"
				label={<span className="sr-only">Rows Per Page</span>}
				options={rowsPerPageOptions}
				value={rowsPerPage}
				onValueChange={onRowsPerPageChange}
				disabled={disabled}
			/>
			<div className="flex items-center gap-3">
				<span aria-live="polite">
					{startRow}-{endRow} of {totalCount}
				</span>
				<div className="flex items-center gap-1">
					<Button
						variant="outline"
						size="icon-sm"
						aria-label="First page"
						disabled={disabled || isFirstPage}
						onClick={() => onPageChange(0)}
					>
						<ChevronsLeft aria-hidden />
					</Button>
					<Button
						variant="outline"
						size="icon-sm"
						aria-label="Previous page"
						disabled={disabled || isFirstPage}
						onClick={() => onPageChange(page - 1)}
					>
						<ChevronLeft aria-hidden />
					</Button>
					<Button
						variant="outline"
						size="icon-sm"
						aria-label="Next page"
						disabled={disabled || isLastPage}
						onClick={() => onPageChange(page + 1)}
					>
						<ChevronRight aria-hidden />
					</Button>
					<Button
						variant="outline"
						size="icon-sm"
						aria-label="Last page"
						disabled={disabled || isLastPage}
						onClick={() => onPageChange(totalPages - 1)}
					>
						<ChevronsRight aria-hidden />
					</Button>
				</div>
			</div>
		</div>
	);
};
