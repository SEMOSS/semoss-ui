import { type CollaborationTheme, PlatformThemeBanner } from "@semoss/shared";
import { Avatar, AvatarFallback } from "@semoss/ui/avatar";
import { Badge } from "@semoss/ui/badge";
import { Button } from "@semoss/ui/button";
import { Card, CardContent, CardHeader } from "@semoss/ui/card";
import { Skeleton } from "@semoss/ui/skeleton";
import { surfaceVariants } from "@semoss/ui/surface";
import { cn } from "@semoss/ui/utils";
import { ThemeEditorMockBrand } from "./theme-editor-mock-brand";

/** Props for {@link ThemeEditorMockCollaboration}. */
export interface ThemeEditorMockCollaborationProps {
	section: CollaborationTheme;
	mode: "light" | "dark";
}

/**
 * A picture of the collaboration app's day view for the preview: the brand with its accent
 * character, a navigation rail, and a column of routine and inbox cards. App text is drawn as
 * placeholder bars.
 */
export const ThemeEditorMockCollaboration = ({
	section,
	mode,
}: ThemeEditorMockCollaborationProps) => {
	const { brand, html } = section;
	return (
		<div className="flex size-full flex-col">
			<PlatformThemeBanner banner={html.banner} />
			<header className="flex h-16 shrink-0 items-center gap-4 px-6">
				<ThemeEditorMockBrand
					name={brand.name}
					logo={(mode === "dark" && brand.logoDark) || brand.logo}
					showName
					accent={brand.nameAccent}
				/>
				<div className="ms-auto flex items-center gap-3">
					<Button size="sm">
						<Skeleton className="shimmer-none bg-primary-foreground/40 h-3 w-16" />
					</Button>
					<Avatar>
						<AvatarFallback />
					</Avatar>
				</div>
			</header>
			<div className="flex min-h-0 flex-1 gap-6 px-6 pb-6">
				<nav
					className={cn(
						surfaceVariants({ material: "sidebar" }),
						"flex w-16 shrink-0 flex-col items-center gap-4 rounded-2xl py-4",
					)}
				>
					{[0, 1, 2, 3].map((row) => (
						<Skeleton
							key={row}
							className={cn(
								"shimmer-none size-8 rounded-lg",
								row === 0 && "bg-primary",
							)}
						/>
					))}
				</nav>
				<main className="grid min-w-0 flex-1 grid-cols-3 gap-6">
					{[0, 1, 2].map((column) => (
						<div key={column} className="flex flex-col gap-4">
							<Skeleton className="shimmer-none h-5 w-32" />
							{[0, 1].map((card) => (
								<Card key={card}>
									<CardHeader className="flex items-center gap-2">
										<Skeleton className="shimmer-none h-3 flex-1" />
										<Badge
											variant={
												card === 0 ? "success" : "info"
											}
										>
											<Skeleton className="shimmer-none h-2 w-8 bg-current/30" />
										</Badge>
									</CardHeader>
									<CardContent className="flex flex-col gap-2">
										<Skeleton className="shimmer-none h-3" />
										<Skeleton className="shimmer-none h-3 w-2/3" />
									</CardContent>
								</Card>
							))}
						</div>
					))}
				</main>
			</div>
		</div>
	);
};
