import { Link } from "react-router";
import { Button } from "@semoss/ui/button";
import { Muted } from "@semoss/ui/typography";
import ErrorSvg from "@/assets/img/error.svg";
import ErrorDarkSvg from "@/assets/img/error-dark.svg";

interface ResourceNotFoundProps {
	path?: string;
}

export const ResourceNotFound = ({ path }: ResourceNotFoundProps) => {
	return (
		<div className="flex h-full min-h-[60vh] flex-col items-center justify-center gap-4 text-center">
			{/* an <img> cannot read the theme tokens, so each theme has its own drawing */}
			<img
				src={ErrorSvg}
				className="h-[25%] max-h-[200px] dark:hidden"
				alt=""
			/>
			<img
				src={ErrorDarkSvg}
				className="hidden h-[25%] max-h-[200px] dark:block"
				alt=""
			/>
			<h2 className="text-xl font-semibold">
				This resource was not found
			</h2>
			<Muted>
				The item you are looking for may have been removed or you may
				not have access to it.
			</Muted>
			{path && (
				<Link to={path} className="text-inherit">
					<Button variant="link">Go Back</Button>
				</Link>
			)}
		</div>
	);
};
