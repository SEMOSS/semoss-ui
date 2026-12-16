import { ExternalLink } from "lucide-react";
import { Button } from "@semoss/ui/button";
import { Card } from "@semoss/ui/card";
import { H3, P } from "@semoss/ui/typography";

interface SystemAppCardProps extends React.HTMLAttributes<HTMLAnchorElement> {
	name: string;
	description: string;
	href: string;
	img: string;
	darkImg?: string;
}

/**
 * System App Card Component
 */
export const SystemAppCard = ({
	name,
	description,
	href,
	img,
	darkImg,
	...props
}: SystemAppCardProps) => {
	return (
		<a
			href={href}
			className="group block w-full rounded-3xl outline-none"
			{...props}
		>
			<Card className="group-focus-visible:ring-ring/25 group-hover:bg-accent relative h-full min-h-46 cursor-pointer gap-0 p-0 group-focus-visible:ring-3">
				<div className="flex h-full flex-row">
					{/* Left content */}
					<div className="flex w-1/2 flex-col p-4">
						<div className="flex items-start justify-between">
							<H3>{name}</H3>
						</div>

						<P className="text-muted-foreground my-2 line-clamp-3 text-sm">
							{description}
						</P>

						<div className="mt-auto flex items-center gap-3">
							<Button
								variant="default"
								size="sm"
								className="flex items-center gap-2"
								onClick={(e) => {
									e.stopPropagation();
									e.preventDefault();
									window.open(
										href,
										"_blank",
										"noopener,noreferrer",
									);
								}}
							>
								Open
								<ExternalLink />
							</Button>
						</div>
					</div>

					{/* Right illustration - fills right half on md+ and sits below on small */}
					<div className="relative w-1/2">
						<div className="absolute inset-0 h-full w-full overflow-hidden">
							<img
								src={img}
								alt={`${name} illustration`}
								className={`absolute inset-0 h-full w-full transform object-cover object-right ${darkImg ? "dark:hidden" : ""}`}
							/>
							{darkImg ? (
								<img
									src={darkImg}
									alt={`${name} illustration`}
									className="absolute inset-0 hidden h-full w-full transform object-cover object-right dark:block"
								/>
							) : null}
						</div>
					</div>
				</div>
			</Card>
		</a>
	);
};
