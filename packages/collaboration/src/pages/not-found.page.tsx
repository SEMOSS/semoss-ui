import { ArrowLeft } from "lucide-react";
import { Link } from "react-router";
import { buttonVariants } from "@semoss/ui/button";
import { cn } from "@semoss/ui/utils";
import { EmptyView } from "@/components/common/empty-view";

/** The page for an unknown address, with a way back home. */
export function NotFoundPage({ title = "Page not found" }: { title?: string }) {
	return (
		<EmptyView
			title={title}
			action={
				<Link
					to="/"
					className={cn(buttonVariants({ variant: "outline" }))}
				>
					<ArrowLeft />
					Back to Home
				</Link>
			}
		>
			Not Found.
		</EmptyView>
	);
}
