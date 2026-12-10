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

	/** Decorative artwork at the end of the hero. */
	imageUrl: string;

	/** Artwork to use in dark mode. */
	darkImageUrl?: string;
}

/**
 * The landing hero: an `H2` title, a `Lead`, and one call to action on a glass section, with the
 * artwork and two soft glass light shapes as quiet decoration.
 */
export const BannerSection = (props: BannerSectionProps) => {
	const { tagline, imageUrl, darkImageUrl, description, link } = props;

	return (
		<section
			className={cn(
				surfaceVariants({ material: "glass" }),
				"relative flex w-full flex-col items-start gap-4 overflow-hidden rounded-3xl px-10 py-9",
			)}
		>
			<div
				aria-hidden="true"
				className="bg-primary/15 pointer-events-none absolute -start-16 -top-20 size-64 rounded-full blur-3xl"
			/>
			<div
				aria-hidden="true"
				className="bg-chart-2/15 pointer-events-none absolute end-1/3 -bottom-24 size-72 rounded-full blur-3xl"
			/>
			<img
				alt=""
				aria-hidden="true"
				src={imageUrl}
				className={cn(
					"pointer-events-none absolute inset-y-0 end-0 h-full w-1/2 object-cover object-left opacity-40",
					darkImageUrl && "dark:hidden",
				)}
			/>
			{darkImageUrl ? (
				<img
					alt=""
					aria-hidden="true"
					src={darkImageUrl}
					className="pointer-events-none absolute inset-y-0 end-0 hidden h-full w-1/2 object-cover object-left opacity-40 dark:block"
				/>
			) : null}
			<div className="relative flex max-w-3xl flex-col items-start gap-4">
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
				>
					{link.label}
				</Button>
			</div>
		</section>
	);
};
