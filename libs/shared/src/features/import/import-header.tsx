import type { ReactNode } from "react";
import { surfaceVariants } from "@semoss/ui/surface";
import { cn } from "@semoss/ui/utils";

export interface ImportHeaderProps {
	/** Page title, such as the catalog's name or the engine being connected. */
	title: string;
	/** Helper text under the title. */
	description?: ReactNode;
	/** Logo URL for the tile at the start. */
	icon?: string;
	/**
	 * Letters for the tile when there is no logo, such as "AG". Pass either this or `icon` to show
	 * a tile; with neither the header is title-only.
	 */
	initials?: string;
	/**
	 * A logo node for the tile, such as an engine icon component; takes the place of `icon` and
	 * `initials`.
	 */
	media?: ReactNode;
	/** A control at the end, such as an "Upload" button. */
	action?: ReactNode;
	/** Prefix for the icon/title/description test ids (e.g. "database"). */
	testIdPrefix?: string;
	/** Extra classes for the row. */
	className?: string;
}

/**
 * The header every import page starts with, catalog or form: an optional logo tile, the title, a
 * summary and an end action. One component, so a catalog and the form it opens line up.
 */
export const ImportHeader = ({
	title,
	description,
	icon,
	initials,
	media,
	action,
	testIdPrefix,
	className,
}: ImportHeaderProps) => {
	const testId = (part: string) =>
		testIdPrefix ? `${testIdPrefix}-form-${part}` : undefined;
	return (
		<div
			className={cn(
				"flex items-start justify-between gap-3 sm:items-center",
				className,
			)}
		>
			<div className="flex min-w-0 items-center gap-3">
				{media || icon || initials ? (
					<span
						className={cn(
							surfaceVariants({ material: "control" }),
							"flex size-10 shrink-0 items-center justify-center overflow-hidden rounded-xl text-xs font-semibold",
						)}
					>
						{media ? (
							media
						) : icon ? (
							<img
								src={icon}
								alt=""
								className="size-full object-cover"
								data-testid={testId("icon")}
							/>
						) : (
							<span aria-hidden="true">{initials}</span>
						)}
					</span>
				) : null}
				<div className="flex min-w-0 flex-col">
					<h1
						className="truncate text-2xl leading-8 font-semibold tracking-tight"
						data-testid={testId("title")}
					>
						{title}
					</h1>
					{description ? (
						<p
							className="text-muted-foreground text-sm"
							data-testid={testId("description")}
						>
							{description}
						</p>
					) : null}
				</div>
			</div>
			{action ? <div className="shrink-0">{action}</div> : null}
		</div>
	);
};
