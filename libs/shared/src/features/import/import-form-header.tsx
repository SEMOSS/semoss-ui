import type { ReactNode } from "react";

export interface ImportFormHeaderProps {
	/** Form title, such as the engine's name. */
	title: string;
	/** Helper text under the title. */
	description?: string;
	/** Logo for the tile at the start; omit for a title-only header. */
	icon?: string;
	/** A control at the end, such as an "Upload" button. */
	action?: ReactNode;
	/** Prefix for the icon/title/description test ids (e.g. "database"). */
	testIdPrefix?: string;
}

/** The header above a form's sections: an optional logo tile, the title, a summary and an action. */
export const ImportFormHeader = ({
	title,
	description,
	icon,
	action,
	testIdPrefix,
}: ImportFormHeaderProps) => (
	<div className="flex items-center justify-between gap-3">
		<div className="flex min-w-0 items-center gap-3">
			{icon ? (
				<span className="flex size-10 shrink-0 items-center justify-center overflow-hidden rounded-xl">
					<img
						src={icon}
						alt=""
						className="size-full object-cover"
						data-testid={
							testIdPrefix
								? `${testIdPrefix}-form-icon`
								: undefined
						}
					/>
				</span>
			) : null}
			<div className="flex min-w-0 flex-col">
				<h2
					className="truncate text-xl leading-7 font-semibold tracking-tight"
					data-testid={
						testIdPrefix ? `${testIdPrefix}-form-title` : undefined
					}
				>
					{title}
				</h2>
				{description ? (
					<p
						className="text-muted-foreground text-sm"
						data-testid={
							testIdPrefix
								? `${testIdPrefix}-form-description`
								: undefined
						}
					>
						{description}
					</p>
				) : null}
			</div>
		</div>
		{action ? <div className="shrink-0">{action}</div> : null}
	</div>
);
