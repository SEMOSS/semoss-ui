import { ArrowUpIcon, PlusIcon } from "lucide-react";
import { PlatformThemeBanner, type PlaygroundTheme } from "@semoss/shared";
import { Avatar, AvatarFallback, AvatarImage } from "@semoss/ui/avatar";
import { Button } from "@semoss/ui/button";
import { Skeleton } from "@semoss/ui/skeleton";
import { surfaceVariants } from "@semoss/ui/surface";
import { cn } from "@semoss/ui/utils";
import { ThemeEditorMockBrand } from "./theme-editor-mock-brand";

/** Props for {@link ThemeEditorMockPlayground}. */
export interface ThemeEditorMockPlaygroundProps {
	section: PlaygroundTheme;
	mode: "light" | "dark";
}

/**
 * A picture of the playground's landing for the preview: the sidebar with the theme's own items and
 * chat history (unless hidden), the greeting over the landing illustration, and the prompt box
 * with the model picker when it is on. App text is drawn as placeholder bars.
 */
export const ThemeEditorMockPlayground = ({
	section,
	mode,
}: ThemeEditorMockPlaygroundProps) => {
	const { brand, featureFlags, html, navigation, background } = section;
	const dark = mode === "dark";
	const illustration =
		(dark && background.illustrations.landingDark) ||
		background.illustrations.landing;
	const items = [...navigation.headerItems, ...navigation.footerItems];
	return (
		<div className="flex size-full">
			<aside
				className={cn(
					surfaceVariants({ material: "sidebar" }),
					"flex w-64 shrink-0 flex-col gap-3 rounded-none border-y-0 border-s-0 p-4",
				)}
			>
				<ThemeEditorMockBrand
					name={brand.name}
					logo={(dark && brand.logoDark) || brand.logo}
					showName
				/>
				<Button variant="outline" className="justify-start">
					<PlusIcon />
					<Skeleton className="shimmer-none h-3 w-20" />
				</Button>
				{items.map((item) => (
					<div
						key={`${item.name}-${item.path}`}
						className="flex items-center gap-3 rounded-lg p-2 text-sm"
					>
						<Avatar size="sm" className="rounded-md">
							{item.icon ? (
								<AvatarImage
									src={(dark && item.iconDark) || item.icon}
									alt=""
								/>
							) : null}
							<AvatarFallback className="rounded-md">
								{item.name.slice(0, 1)}
							</AvatarFallback>
						</Avatar>
						<span className="truncate">{item.name}</span>
					</div>
				))}
				{featureFlags.hideChatHistory
					? null
					: [0, 1, 2, 3, 4].map((row) => (
							<Skeleton key={row} className="shimmer-none h-3" />
						))}
			</aside>
			<main className="flex min-w-0 flex-1 flex-col">
				<PlatformThemeBanner banner={html.banner} />
				<div className="flex flex-1 flex-col items-center justify-center gap-6 p-10">
					{illustration ? (
						<img
							src={illustration}
							alt=""
							className="h-32 object-contain"
						/>
					) : null}
					<Skeleton className="shimmer-none h-8 w-96" />
					<div
						className={cn(
							surfaceVariants({ material: "card" }),
							"flex w-full max-w-2xl flex-col gap-4 rounded-3xl p-4",
						)}
					>
						<Skeleton className="shimmer-none h-3 w-1/2" />
						<div className="flex items-center gap-2">
							{featureFlags.enableModelSelect ? (
								<Button variant="secondary" size="sm">
									<Skeleton className="shimmer-none h-3 w-20" />
								</Button>
							) : null}
							<Button
								size="icon"
								className="ms-auto rounded-full"
							>
								<ArrowUpIcon />
							</Button>
						</div>
					</div>
					{featureFlags.enableSuggestions ? (
						<div className="flex gap-3">
							{[0, 1, 2].map((chip) => (
								<Skeleton
									key={chip}
									className="shimmer-none h-8 w-40 rounded-full"
								/>
							))}
						</div>
					) : null}
				</div>
			</main>
		</div>
	);
};
