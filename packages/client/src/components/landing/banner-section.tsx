import { ChevronRight } from "lucide-react";
import { Button } from "@semoss/ui/button";
import { surfaceVariants } from "@semoss/ui/surface";
import { H2, Lead } from "@semoss/ui/typography";
import { cn } from "@semoss/ui/utils";

interface BannerSectionProps {
	/** Hero title. */
	tagline: string;

	/** Supporting copy under the title. */
	description: string;

	/** Where the call to action goes and what it says. */
	link: {
		label: string;
		to: string;
	};
}

/**
 * The landing hero, per the board: an `H2` title, a `Lead`, and one `lg` call to action with a
 * trailing chevron on a translucent section. Three translucent orbs at the end are quiet decoration, drawn
 * from the surface and lift tokens instead of artwork so they follow the theme.
 */
export const BannerSection = (props: BannerSectionProps) => {
	const { tagline, description, link } = props;

	return (
		<section
			className={cn(
				surfaceVariants({ material: "control" }),
				"relative flex w-full flex-col items-start overflow-hidden rounded-3xl px-10 py-9",
			)}
		>
			<div
				aria-hidden="true"
				className="pointer-events-none absolute inset-0 hidden opacity-90 md:block"
			>
				<div className="border-edge from-foreground/15 to-foreground/5 absolute end-13 top-4.5 size-38 rounded-full border bg-linear-200 shadow-lg" />
				<div
					className={cn(
						surfaceVariants({ material: "control" }),
						"from-edge via-control to-foreground/10 absolute end-31 top-13 size-48 rounded-full bg-linear-150 shadow-lg",
					)}
				/>
				<div
					className={cn(
						surfaceVariants({ material: "control" }),
						"from-edge via-control to-foreground/10 absolute end-60 top-36.5 h-12 w-43 rounded-full bg-linear-150 shadow-lg",
					)}
				/>
			</div>
			<div className="relative flex max-w-3xl flex-col items-start gap-3.5">
				<H2>{tagline}</H2>
				<Lead>{description}</Lead>
				<Button
					render={
						<a
							href={link.to}
							target="_blank"
							rel="noopener noreferrer"
						/>
					}
					nativeButton={false}
					role="link"
					variant="default"
					size="lg"
					className="mt-1"
				>
					{link.label}
					<ChevronRight
						data-icon="inline-end"
						className="opacity-70"
					/>
				</Button>
			</div>
		</section>
	);
};
