import type { ReactNode } from "react";
import { surfaceVariants } from "@semoss/ui/surface";
import { cn } from "@semoss/ui/utils";

export interface ImportGroupProps {
	/** Group name, such as a provider. */
	title: string;
	/** Logo URL for the small tile before the name. */
	icon?: string;
	/** Letters for the tile when there is no logo. */
	initials?: string;
	/**
	 * A logo node for the tile, such as an engine icon component; takes the place of `icon` and
	 * `initials`.
	 */
	media?: ReactNode;
	/** The group's content, usually an `ImportGrid` of tiles. */
	children: ReactNode;
	/** Test id for the heading. */
	testId?: string;
}

/** A labelled group of catalog tiles, such as one provider's models. */
export const ImportGroup = ({
	title,
	icon,
	initials,
	media,
	children,
	testId,
}: ImportGroupProps) => (
	<section className="flex flex-col gap-3">
		<h2
			className="flex items-center gap-2 text-xl font-semibold tracking-tight"
			data-testid={testId}
		>
			{media || icon || initials ? (
				<span
					className={cn(
						surfaceVariants({ material: "control" }),
						"flex size-6 shrink-0 items-center justify-center overflow-hidden rounded-md text-xs font-semibold",
					)}
				>
					{media ? (
						media
					) : icon ? (
						<img
							src={icon}
							alt=""
							className="size-full object-cover"
						/>
					) : (
						<span aria-hidden="true">{initials}</span>
					)}
				</span>
			) : null}
			{title}
		</h2>
		{children}
	</section>
);
