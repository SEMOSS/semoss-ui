import { PlusIcon } from "lucide-react";
import { type ClientTheme, PlatformThemeBanner } from "@semoss/shared";
import { Avatar, AvatarFallback } from "@semoss/ui/avatar";
import { Button } from "@semoss/ui/button";
import { Card, CardContent } from "@semoss/ui/card";
import { Skeleton } from "@semoss/ui/skeleton";
import { surfaceVariants } from "@semoss/ui/surface";
import { cn } from "@semoss/ui/utils";
import { ThemeEditorMockBrand } from "./theme-editor-mock-brand";

/** Props for {@link ThemeEditorMockClient}. */
export interface ThemeEditorMockClientProps {
	section: ClientTheme;
	mode: "light" | "dark";
}

/**
 * A picture of the client's home for the preview: banner, app bar with the brand, sidebar with the
 * help links, and a catalog grid. App text is drawn as placeholder bars, so only what the theme
 * sets reads as words.
 */
export const ThemeEditorMockClient = ({
	section,
	mode,
}: ThemeEditorMockClientProps) => {
	const { brand, featureFlags, html, help } = section;
	return (
		<div className="flex size-full flex-col">
			<PlatformThemeBanner banner={html.banner} />
			<header
				className={cn(
					surfaceVariants({ material: "control" }),
					"flex h-16 shrink-0 items-center gap-4 border-x-0 border-t-0 px-5",
				)}
			>
				<ThemeEditorMockBrand
					name={brand.navName || brand.name}
					logo={(mode === "dark" && brand.logoDark) || brand.logo}
					showName={featureFlags.showNameWithLogo}
				/>
				<Skeleton className="shimmer-none ms-auto h-9 w-80" />
				<Avatar>
					<AvatarFallback />
				</Avatar>
			</header>
			<div className="flex min-h-0 flex-1 gap-5 p-5">
				<aside
					className={cn(
						surfaceVariants({ material: "sidebar" }),
						"flex w-60 shrink-0 flex-col gap-3 rounded-2xl p-4",
					)}
				>
					{[0, 1, 2, 3, 4].map((row) => (
						<div
							key={row}
							className={cn(
								"flex items-center gap-3 rounded-lg p-2",
								row === 0 && "bg-accent",
							)}
						>
							<Skeleton className="shimmer-none size-5 rounded-md" />
							<Skeleton className="shimmer-none h-3 flex-1" />
						</div>
					))}
					<div className="text-muted-foreground mt-auto flex flex-col gap-2 text-sm">
						{help.links.map((link) => (
							<span
								key={`${link.label}-${link.url}`}
								className="truncate"
							>
								{link.label}
							</span>
						))}
					</div>
				</aside>
				<main className="flex min-w-0 flex-1 flex-col gap-5">
					<div className="flex items-center gap-3">
						<Skeleton className="shimmer-none h-7 w-64" />
						<Button className="ms-auto" size="lg">
							<PlusIcon />
							<Skeleton className="shimmer-none bg-primary-foreground/40 h-3 w-16" />
						</Button>
					</div>
					<div className="grid grid-cols-4 gap-5">
						{[0, 1, 2, 3, 4, 5, 6, 7].map((card) => (
							<Card key={card}>
								<CardContent className="flex flex-col gap-3">
									<Skeleton className="shimmer-none h-20 rounded-xl" />
									<Skeleton className="shimmer-none h-3 w-3/4" />
									<Skeleton className="shimmer-none h-3 w-1/2" />
								</CardContent>
							</Card>
						))}
					</div>
				</main>
			</div>
		</div>
	);
};
