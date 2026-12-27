import type { ReactNode } from "react";
import { Muted } from "@semoss/ui/typography";
import { cn } from "@semoss/ui/utils";
import errorSvg from "../../assets/img/error.svg?url";
import errorDarkSvg from "../../assets/img/error-dark.svg?url";

/** Props for {@link ErrorState}. */
export interface ErrorStateProps {
	/** Heading of the error. */
	title?: string;

	/** Explanation shown under the title. */
	description?: ReactNode;

	/** Extra lines or the recovery action, shown under the description. */
	children?: ReactNode;

	/** Classes merged onto the wrapper, such as its size or positioning. */
	className?: string;

	/**
	 * Replaces the built-in drawing, for an app whose theme ships its own.
	 * Without `dark`, `light` is the one image shown in every mode, for a
	 * caller that has already picked the image for the current mode.
	 */
	illustration?: { light: string; dark?: string };
}

/**
 * The error screen every app shares: the error illustration, a title, a
 * description and an optional action, centered in its wrapper. It fills the
 * screen by default; pass `className` to size it to a card or panel instead.
 */
export const ErrorState = ({
	title,
	description,
	children,
	className,
	illustration,
}: ErrorStateProps) => {
	return (
		<div
			className={cn(
				"flex h-screen w-screen flex-col items-center justify-center gap-2 p-4 text-center",
				className,
			)}
		>
			{/* an <img> cannot read the theme tokens, so each theme has its own drawing */}
			{illustration && !illustration.dark ? (
				<img src={illustration.light} className="h-40" alt="" />
			) : (
				<>
					<img
						src={illustration?.light ?? errorSvg}
						className="h-40 dark:hidden"
						alt=""
					/>
					<img
						src={illustration?.dark ?? errorDarkSvg}
						className="hidden h-40 dark:block"
						alt=""
					/>
				</>
			)}
			{title ? <h2 className="text-xl font-semibold">{title}</h2> : null}
			{description ? <Muted>{description}</Muted> : null}
			{children}
		</div>
	);
};
