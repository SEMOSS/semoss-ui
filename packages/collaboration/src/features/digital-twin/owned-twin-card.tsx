import { ArrowUpRight, Brain, Ellipsis, Settings } from "lucide-react";
import { Link } from "react-router";
import { Button, buttonVariants } from "@semoss/ui/button";
import {
	DropdownMenu,
	DropdownMenuContent,
	DropdownMenuItem,
	DropdownMenuTrigger,
} from "@semoss/ui/dropdown-menu";
import { H3, P } from "@semoss/ui/typography";
import { cn } from "@semoss/ui/utils";
import { AgentAvatar } from "@/components/common/agent-avatar";
import { agentImageUrl } from "@/features/agents/api/agent-image";
import { topicTone } from "@/features/collaboration/topic-tone";
import {
	twinChatPath,
	twinContentsPath,
	twinSettingsPath,
} from "@/lib/workspace-paths";
import type { DigitalTwin } from "./api/digital-twin";
import { TwinArchetypeBadge } from "./twin-archetype-badge";
import "./twin-gallery.css";

/** An owned twin's portrait, chat, knowledge and settings in the gallery. */
export function OwnedTwinCard({
	twin,
	updateCount,
}: {
	/** The twin its owner can open or manage. */
	twin: DigitalTwin;
	/** Source changes waiting for the owner to review. */
	updateCount: number;
}) {
	const portrait = agentImageUrl(twin.id);
	const links = [
		{
			to: twinContentsPath(undefined, twin.id),
			label: "What it knows",
			icon: <Brain aria-hidden="true" className="size-3.5" />,
		},
		{
			to: twinSettingsPath(twin.id),
			label: "Manage",
			icon: <Settings aria-hidden="true" className="size-3.5" />,
		},
	];
	const updates =
		updateCount === 1
			? "1 update to review"
			: `${updateCount} updates to review`;
	return (
		<li className="bg-card text-card-foreground flex min-w-0 flex-col overflow-hidden rounded-xl border">
			<div className="flex min-w-0 grow items-center @lg/twins:flex-col @lg/twins:items-stretch">
				<div className="twin-gallery-cover relative isolate flex min-w-0 grow items-center gap-3 overflow-hidden p-2 @lg/twins:aspect-[2.15/1] @lg/twins:items-end @lg/twins:p-4 @5xl/twins:p-5">
					<div
						aria-hidden="true"
						className={cn(
							"twin-gallery-art pointer-events-none absolute inset-0 -z-10 hidden overflow-hidden @lg/twins:block",
							topicTone(twin.id),
						)}
					>
						<span
							className="twin-gallery-wash"
							style={{ backgroundImage: `url("${portrait}")` }}
						/>
					</div>
					<AgentAvatar
						agent={{ name: twin.name, avatar: portrait }}
						shape="rounded"
						className="twin-gallery-portrait size-10"
					/>
					<H3 className="@lg/twins:text-primary-foreground relative z-10 min-w-0 text-sm leading-tight font-semibold tracking-tight wrap-anywhere @lg/twins:max-w-3/5 @lg/twins:text-xl @lg/twins:leading-none @lg/twins:text-balance @3xl/twins:text-3xl @6xl/twins:text-4xl">
						{twin.name}
					</H3>
					{twin.archetype && (
						<TwinArchetypeBadge
							archetype={twin.archetype}
							className="relative z-10 @lg/twins:absolute @lg/twins:top-3 @lg/twins:left-4"
						/>
					)}
				</div>
				<div className="flex shrink-0 flex-wrap items-center justify-end gap-1 p-2 @lg/twins:justify-start @lg/twins:px-3 @lg/twins:py-2.5">
					<Link
						to={twinChatPath(twin.id)}
						aria-label={`Chat: ${twin.name}`}
						className={cn(
							buttonVariants({ size: "sm" }),
							"bg-foreground text-background hover:bg-foreground/85 @lg/twins:me-auto pointer-coarse:min-h-11",
						)}
					>
						Chat <ArrowUpRight aria-hidden="true" />
					</Link>
					{links.map(({ to, label, icon }) => (
						<Link
							to={to}
							aria-label={`${label}: ${twin.name}`}
							key={to}
							className={cn(
								buttonVariants({
									variant: "ghost",
									size: "sm",
								}),
								"text-muted-foreground hidden px-2 @lg/twins:inline-flex pointer-coarse:min-h-11",
							)}
						>
							{icon}
							{label}
						</Link>
					))}
					<DropdownMenu>
						<DropdownMenuTrigger
							render={
								<Button
									type="button"
									size="icon-sm"
									variant="ghost"
									aria-label={`More options for ${twin.name}`}
									className="@lg/twins:hidden pointer-coarse:size-11"
								/>
							}
						>
							<Ellipsis aria-hidden="true" />
						</DropdownMenuTrigger>
						<DropdownMenuContent align="end">
							{links.map(({ to, label, icon }) => (
								<DropdownMenuItem
									key={to}
									render={<Link to={to} />}
								>
									{icon}
									{label}
								</DropdownMenuItem>
							))}
						</DropdownMenuContent>
					</DropdownMenu>
				</div>
			</div>
			<P className="text-muted-foreground border-t px-3 py-1.5 text-xs">
				Snapshot · Sees only what you copied
			</P>
			{updateCount > 0 && (
				<Link
					to={twinContentsPath("updates", twin.id)}
					aria-label={`${updates}: ${twin.name}`}
					className="hover:text-primary focus-visible:outline-ring flex min-h-8 items-center border-t px-3 py-1 text-sm underline underline-offset-2 focus-visible:outline-2 focus-visible:-outline-offset-2 pointer-coarse:min-h-11"
				>
					{updates}
				</Link>
			)}
		</li>
	);
}
