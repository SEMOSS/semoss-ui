import {
	type ComponentPropsWithRef,
	type ForwardedRef,
	forwardRef,
	type JSX,
} from "react";
import { cn } from "@semoss/ui/utils";

type SectionProps = ComponentPropsWithRef<"section">;

const _Section = (
	props: SectionProps,
	ref: ForwardedRef<HTMLDivElement>,
): JSX.Element => {
	const { children, className, ...otherProps } = props;

	return (
		<section
			ref={ref}
			className={cn(
				"border-border mb-2 border-b pb-2 last:mb-0 last:border-b-0",
				className,
			)}
			{...otherProps}
		>
			{children}
		</section>
	);
};

export const Section = forwardRef(_Section);
